import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ProductionEntry, ProductionStopItem } from '../../types';
import { WarehouseVolumeBreakdownModal } from './WarehouseVolumeBreakdownModal';
import { InteractiveRangeCalendarModal } from './InteractiveRangeCalendarModal';
import { 
  getMonthlyRebeneficioFromEntries, 
  getWeeklyMatrixFromEntries, 
  hoursToTime, 
  timeToHours,
  loadRebeneficioTarget,
  saveRebeneficioTarget,
  RebeneficioTargetConfig,
  loadSectorTargets,
  SectorTargetConfig,
  parseDateSafe,
  formatStopDuration,
  calculateStopDurationMinutes,
} from '../../services/warehouseData';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData } from '../../services/pdfExportService';
import { getDailyProductionSummary, DailyProductionConsolidated, normalizeShiftName } from '../../services/dailyProductionConsolidationService';
import { Card } from '../ui';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  LineChart, 
  Line, 
  CartesianGrid, 
  ReferenceLine,
  Cell,
  LabelList,
  Legend
} from 'recharts';
import { 
  TrendingUp, 
  Clock, 
  Activity, 
  BarChart3, 
  Award, 
  Zap, 
  Target, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  TrendingDown,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileJson,
  X,
  Check,
  Users,
  FileText,
  AlertCircle,
  Building2,
  Layers,
  PauseCircle,
  ArrowDownToLine,
  RotateCcw,
  Box,
  Package,
  Tag,
  Truck,
  Cog,
  ShoppingBag,
  Container,
  Globe,
  CalendarCheck,
  Calendar,
  CalendarRange,
  Search,
  Filter
} from 'lucide-react';

const getCleanSacas = (c: ProductionEntry): number => {
  let val = Number(c.qtddSacas);
  if (isNaN(val) || val <= 0) return 0;
  if (val > 1000000) {
    const s = String(val);
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  }
  return Math.round(val);
};

const isTerceiroRecord = (e: { tipoOperacao?: string; clienteTerceiro?: string }): boolean =>
  e.tipoOperacao === 'TERCEIRO' || Boolean(e.clienteTerceiro && e.clienteTerceiro.trim() !== '');

const formatDateBR = (iso: string): string => {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return iso;
};

interface WarehouseDashboardTabProps {
  entries: ProductionEntry[];
  selectedDate: string;
  onDateChange?: (date: string) => void;
  onOpenFechamentoModal?: () => void;
}

interface SectorCardData {
  title: string;
  category: string;
  themeColor: string;
  producaoTotal: number;
  qtddSacaHora: number;
  horasComProd: string;
  horasSemProd: string;
  tempoParadaMinutos: number;
  tempoParadaStr: string;
  paradasNaoPlanejadasMinutos: number;
  paradasNaoPlanejadasStr: string;
  paradasCount: number;
  motivosParadas: string[];
  paradasPorTurno: Array<{
    shiftName: string;
    totalMinutos: number;
    naoPlanejadasMinutos: number;
    motivos: string[];
  }>;
  colaboradores: number;
  eficiencia: number;
  hasTarget: boolean;
  targetConfig: SectorTargetConfig;
  targetAtingida: boolean;
  statusText: string;
  statusType: 'success' | 'warning' | 'danger' | 'neutral' | 'repasse';
  detalhes: string;
  apontamentosCount?: number;
  clientes?: string[];
  metaDiaria?: number;
  progressoMeta?: number;
}

interface LeftAlignedTickProps {
  x?: number;
  y?: number;
  payload?: {
    value: string;
  };
}

const LeftAlignedYAxisTick: React.FC<LeftAlignedTickProps> = ({ x = 0, y = 0, payload }) => {
  if (!payload) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-165}
        y={4}
        textAnchor="start"
        fill="#64748b"
        fontSize={9.5}
        fontWeight={700}
        className="fill-slate-700 dark:fill-slate-300 uppercase tracking-tight font-sans"
      >
        {payload.value}
      </text>
    </g>
  );
};

// Helpers visuais para os 8 Cards de Setores
const getSectorIcon = (title: string) => {
  const upper = title.toUpperCase();
  if (upper.includes('RECEB')) {
    return <ArrowDownToLine size={15} className="text-emerald-400" />;
  }
  // Rebenefício (Produção e Repasse): Ícone de engrenagem (Repasse com destaque vermelho/rose por ser produção negativa)
  if (upper.includes('REPASSE') || upper.includes('REBENEF')) {
    const isRepasse = upper.includes('REPASSE');
    return <Cog size={15} className={isRepasse ? "text-rose-400" : "text-amber-400"} />;
  }
  // Embalagem (Stickers/VDP e Coleta/Vácuo): Ícone de bag
  if (upper.includes('EMBALAGEM') || upper.includes('STICKER') || upper.includes('VDP') || upper.includes('COLETA') || upper.includes('VÁCUO')) {
    return <ShoppingBag size={15} className="text-purple-400" />;
  }
  // Expedição (Pilha Simples, Ensaque e Embarque): Ícone de container
  if (upper.includes('EXPEDI') || upper.includes('PILHA') || upper.includes('ENSAQ') || upper.includes('EMBARQ')) {
    const color = upper.includes('EMBARQ') ? 'text-cyan-400' : 'text-teal-400';
    return <Container size={15} className={color} />;
  }
  return <Package size={15} className="text-slate-400" />;
};

const getSectorThemeStyles = (themeColor: string, title: string) => {
  const upper = title.toUpperCase();
  if (upper.includes('REPASSE') || themeColor === 'rose') {
    return {
      border: 'border-rose-500/40 hover:border-rose-500/70',
      headerBg: 'from-rose-950/70 via-slate-900 to-slate-900',
      accentBadge: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      primaryText: 'text-rose-400',
      barColor: 'from-rose-600 to-rose-400',
    };
  }
  if (themeColor === 'amber' || upper.includes('REBENEF')) {
    return {
      border: 'border-amber-500/40 hover:border-amber-500/70',
      headerBg: 'from-amber-950/70 via-slate-900 to-slate-900',
      accentBadge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
      primaryText: 'text-amber-400',
      barColor: 'from-amber-600 to-amber-400',
    };
  }
  if (themeColor === 'purple') {
    return {
      border: 'border-purple-500/40 hover:border-purple-500/70',
      headerBg: 'from-purple-950/70 via-slate-900 to-slate-900',
      accentBadge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
      primaryText: 'text-purple-400',
      barColor: 'from-purple-600 to-purple-400',
    };
  }
  if (themeColor === 'teal') {
    return {
      border: 'border-teal-500/40 hover:border-teal-500/70',
      headerBg: 'from-teal-950/70 via-slate-900 to-slate-900',
      accentBadge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
      primaryText: 'text-teal-400',
      barColor: 'from-teal-600 to-teal-400',
    };
  }
  return {
    border: 'border-emerald-500/40 hover:border-emerald-500/70',
    headerBg: 'from-emerald-950/70 via-slate-900 to-slate-900',
    accentBadge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    primaryText: 'text-emerald-400',
    barColor: 'from-emerald-600 to-emerald-400',
  };
};

const MONTHS_LIST = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
];

export const WarehouseDashboardTab: React.FC<WarehouseDashboardTabProps> = ({
  entries,
  selectedDate,
  onDateChange,
  onOpenFechamentoModal,
}) => {
  const highContrast = false;

  // Load dynamic saved target configurations
  const [rebeneficioTarget, setRebeneficioTarget] = useState<RebeneficioTargetConfig>(() => {
    return loadRebeneficioTarget();
  });
  const [isAddMetaModalOpen, setIsAddMetaModalOpen] = useState(false);
  const [metaDraft, setMetaDraft] = useState<RebeneficioTargetConfig>({ ...rebeneficioTarget });

  // Modo de seleção temporal: 'dia' (Relatório Diário) ou 'periodo' (Relatório por Período)
  const [dateMode, setDateMode] = useState<'dia' | 'periodo'>('dia');
  const [selectedShift, setSelectedShift] = useState<string>('ALL');

  // Motor Central de Consolidação Diária (Source of Truth: Registros Diários com todos os turnos)
  const dailyConsolidated = useMemo(() => {
    return getDailyProductionSummary(entries, selectedDate, {
      metaDiaria: rebeneficioTarget.metaDiaria || 800,
      shiftFilter: selectedShift,
    });
  }, [entries, selectedDate, rebeneficioTarget, selectedShift]);

  // Lista dinâmica e completa de turnos disponíveis para seleção (1º, 2º e 3º turnos padrão + turnos dos registros)
  const availableShiftsForSelect = useMemo(() => {
    const set = new Set<string>(['1º Turno', '2º Turno', '3º Turno']);
    dailyConsolidated.availableShifts.forEach(s => set.add(s));
    entries.forEach(e => {
      if (e.turno) set.add(normalizeShiftName(e.turno));
    });
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      if (numA !== numB) return numA - numB;
      return a.localeCompare(b);
    });
  }, [dailyConsolidated.availableShifts, entries]);

  // Sincroniza o turno selecionado caso mude a data
  useEffect(() => {
    if (selectedShift !== 'ALL' && !availableShiftsForSelect.includes(selectedShift)) {
      setSelectedShift('ALL');
    }
  }, [selectedDate, availableShiftsForSelect, selectedShift]);

  // 7. Filtros e Estado do Painel Gráfico Analítico por Atividade e Período (Final da Página)
  const [analiticoAtividade, setAnaliticoAtividade] = useState<string>('ALL');
  const [analiticoTurno, setAnaliticoTurno] = useState<string>('ALL');
  const [analiticoTipoOperacao, setAnaliticoTipoOperacao] = useState<'TODAS' | 'PROPRIA' | 'TERCEIRO'>('TODAS');
  const [analiticoStartDate, setAnaliticoStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  });
  const [analiticoEndDate, setAnaliticoEndDate] = useState<string>(() => {
    const d = new Date();
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  });

  // Helper local para obter string de data YYYY-MM-DD sem distorção por fuso horário
  const getSafeLocalDateStr = (d: Date = new Date()): string => {
    const yr = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, '0');
    const da = String(d.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  };
  const [startDate, setStartDate] = useState<string>(() => {
    const d = parseDateSafe(selectedDate);
    const dStart = new Date(d);
    dStart.setDate(dStart.getDate() - 6);
    return getSafeLocalDateStr(dStart);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    if (selectedDate && selectedDate.includes('-')) return selectedDate;
    return getSafeLocalDateStr();
  });
  const [isRangeCalendarOpen, setIsRangeCalendarOpen] = useState(false);

  // Sincroniza o período padrão quando a data selecionada for alterada
  useEffect(() => {
    if (selectedDate && selectedDate.includes('-')) {
      const d = parseDateSafe(selectedDate);
      const dStart = new Date(d);
      dStart.setDate(dStart.getDate() - 6);
      setStartDate(getSafeLocalDateStr(dStart));
      setEndDate(getSafeLocalDateStr(d));
    }
  }, [selectedDate]);

  // Busca e filtros nas tabelas dedicadas
  const [capSearchQuery, setCapSearchQuery] = useState('');
  const [tercSearchQuery, setTercSearchQuery] = useState('');
  const [tercSelectedClient, setTercSelectedClient] = useState<string>('TODOS');

  // Ordenação segura de datas do período
  const sortedDates = useMemo(() => {
    if (startDate <= endDate) return { sStart: startDate, sEnd: endDate };
    return { sStart: endDate, sEnd: startDate };
  }, [startDate, endDate]);

  const handleExportBoletimPDF = () => {
    const data = prepareBoletimDiarioData(
      entries,
      selectedDate,
      selectedShift,
      dateMode,
      dateMode === 'periodo' ? sortedDates.sStart : selectedDate,
      dateMode === 'periodo' ? sortedDates.sEnd : selectedDate
    );
    data.summary = dailyConsolidated;
    exportBoletimDiarioPDF(data);
  };

  const sectorTargets = useMemo(() => {
    return loadSectorTargets();
  }, []);

  const dateInputRef = useRef<HTMLInputElement>(null);

  const handleOpenDatePicker = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    try {
      if (dateInputRef.current) {
        if ('showPicker' in HTMLInputElement.prototype) {
          dateInputRef.current.showPicker();
        } else {
          dateInputRef.current.focus();
        }
      }
    } catch {
      dateInputRef.current?.focus();
    }
  };

  // Quick Date Navigation Handlers
  const handlePrevDay = () => {
    if (!onDateChange) return;
    const d = parseDateSafe(selectedDate);
    d.setDate(d.getDate() - 1);
    onDateChange(getSafeLocalDateStr(d));
  };

  const handleNextDay = () => {
    if (!onDateChange) return;
    const d = parseDateSafe(selectedDate);
    d.setDate(d.getDate() + 1);
    onDateChange(getSafeLocalDateStr(d));
  };

  const handleToday = () => {
    if (!onDateChange) return;
    onDateChange(getSafeLocalDateStr(new Date()));
  };

  // Anos disponíveis para filtro: anos dos registros, ano da data selecionada e ano atual
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    entries.forEach(e => {
      if (e.data && e.data.length >= 4) {
        const y = e.data.slice(0, 4);
        if (/^\d{4}$/.test(y)) {
          years.add(y);
        }
      }
    });
    if (selectedDate && selectedDate.length >= 4) {
      const y = selectedDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) {
        years.add(y);
      }
    }
    years.add(new Date().getFullYear().toString());
    return Array.from(years).sort().reverse();
  }, [entries, selectedDate]);

  // Derivação do Ano e Mês selecionados (estritamente sincronizados com selectedDate)
  const selectedYear = useMemo(() => {
    if (selectedDate && selectedDate.length >= 4) {
      const y = selectedDate.slice(0, 4);
      if (/^\d{4}$/.test(y)) return y;
    }
    return availableYears[0] || new Date().getFullYear().toString();
  }, [selectedDate, availableYears]);

  const selectedMonth = useMemo(() => {
    if (selectedDate && selectedDate.length >= 7) {
      const m = selectedDate.slice(5, 7);
      if (/^\d{2}$/.test(m)) return m;
    }
    return String(new Date().getMonth() + 1).padStart(2, '0');
  }, [selectedDate]);

  // Handlers para seleção de Mês e Ano anteriores ou atuais
  const handleMonthFilterChange = (newMonth: string) => {
    if (!onDateChange) return;
    const d = parseDateSafe(selectedDate);
    const y = d.getFullYear();
    const ymPrefix = `${y}-${newMonth}`;
    const matchingDates = entries
      .map(e => e.data)
      .filter((dt): dt is string => Boolean(dt && dt.startsWith(ymPrefix)))
      .sort();
    if (matchingDates.length > 0) {
      onDateChange(matchingDates[matchingDates.length - 1]);
      return;
    }
    const m = parseInt(newMonth, 10);
    const maxDays = new Date(y, m, 0).getDate();
    const currentDayNum = d.getDate();
    const safeDay = String(Math.min(currentDayNum, maxDays)).padStart(2, '0');
    onDateChange(`${y}-${newMonth}-${safeDay}`);
  };

  const handleYearFilterChange = (newYear: string) => {
    if (!onDateChange) return;
    const matchingDates = entries
      .map(e => e.data)
      .filter((dt): dt is string => Boolean(dt && dt.startsWith(newYear)))
      .sort();
    if (matchingDates.length > 0) {
      onDateChange(matchingDates[matchingDates.length - 1]);
      return;
    }
    const d = parseDateSafe(selectedDate);
    const y = parseInt(newYear, 10);
    const m = d.getMonth() + 1;
    const safeMonth = String(m).padStart(2, '0');
    const maxDays = new Date(y, m, 0).getDate();
    const currentDayNum = d.getDate();
    const safeDay = String(Math.min(currentDayNum, maxDays)).padStart(2, '0');
    onDateChange(`${newYear}-${safeMonth}-${safeDay}`);
  };

  // Quick Operation Filter on Dashboard
  const [dashboardOperacaoFilter, setDashboardOperacaoFilter] = useState<'ALL' | 'PROPRIA' | 'TERCEIRO'>('ALL');

  // Modal de Resumo Analítico de Volume (Dia, Mês e Ano)
  const [breakdownModal, setBreakdownModal] = useState<{
    isOpen: boolean;
    periodo: 'dia' | 'mes' | 'ano';
    operacao: 'ALL' | 'PROPRIA' | 'TERCEIRO';
    title: string;
  } | null>(null);

  const openVolumeBreakdownModal = (periodo: 'dia' | 'mes' | 'ano', operacao: 'ALL' | 'PROPRIA' | 'TERCEIRO', title: string) => {
    setBreakdownModal({ isOpen: true, periodo, operacao, title });
  };

  // Escopo de visualização do Gráfico Comparativo Capricornio vs Terceiros (Dia, Mês ou Ano com Meses)
  const [graficoComparativoEscopo, setGraficoComparativoEscopo] = useState<'dia' | 'mes' | 'ano'>('dia');

  // Segregação de Volumes: Empresa Capricornio (Própria) vs Terceiros vs Total Consolidado
  const currentMonth = useMemo(() => `${selectedYear}-${selectedMonth}`, [selectedYear, selectedMonth]);
  const currentYear = useMemo(() => selectedYear, [selectedYear]);

  const volumeSegregado = useMemo(() => {
    // Extrator de quantidade de sacas sempre como número inteiro seguro
    const getCleanSacas = (c: ProductionEntry): number => {
      let val = Number(c.qtddSacas);
      if (isNaN(val) || val <= 0) return 0;
      if (val > 1000000) {
        const s = String(val);
        const match = s.match(/^(\d{1,5})0{6,}\d*$/);
        return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
      }
      return Math.round(val);
    };

    const baseDia = entries.filter(e => e.data === selectedDate);
    const entriesDia = selectedShift === 'ALL'
      ? baseDia
      : baseDia.filter(e => normalizeShiftName(e.turno) === selectedShift);
    const entriesMes = entries.filter(e => e.data && e.data.startsWith(currentMonth));
    const entriesAno = entries.filter(e => e.data && e.data.startsWith(currentYear));

    // Capricornio (Própria)
    const capDia = Math.round(entriesDia.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capMes = Math.round(entriesMes.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capAno = Math.round(entriesAno.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capApontamentosDia = entriesDia.filter(e => !isTerceiroRecord(e)).length;

    // Terceiros
    const tercDia = Math.round(entriesDia.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercMes = Math.round(entriesMes.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercAno = Math.round(entriesAno.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercApontamentosDia = entriesDia.filter(e => isTerceiroRecord(e)).length;

    // Total Consolidado
    const totalDia = Math.round(entriesDia.reduce((acc, c) => acc + getCleanSacas(c), 0));
    const totalMes = Math.round(entriesMes.reduce((acc, c) => acc + getCleanSacas(c), 0));
    const totalAno = Math.round(entriesAno.reduce((acc, c) => acc + getCleanSacas(c), 0));
    const totalApontamentosDia = entriesDia.length;

    // Percentuais de participação
    const capShareDia = totalDia > 0 ? Math.round((capDia / totalDia) * 100) : 0;
    const tercShareDia = totalDia > 0 ? Math.round((tercDia / totalDia) * 100) : 0;
    const capShareMes = totalMes > 0 ? Math.round((capMes / totalMes) * 100) : 0;
    const tercShareMes = totalMes > 0 ? Math.round((tercMes / totalMes) * 100) : 0;
    const capShareAno = totalAno > 0 ? Math.round((capAno / totalAno) * 100) : 0;
    const tercShareAno = totalAno > 0 ? Math.round((tercAno / totalAno) * 100) : 0;

    return {
      capricornio: { dia: capDia, mes: capMes, ano: capAno, apontamentos: capApontamentosDia, shareDia: capShareDia, shareMes: capShareMes, shareAno: capShareAno },
      terceiros: { dia: tercDia, mes: tercMes, ano: tercAno, apontamentos: tercApontamentosDia, shareDia: tercShareDia, shareMes: tercShareMes, shareAno: tercShareAno },
      consolidado: { dia: totalDia, mes: totalMes, ano: totalAno, apontamentos: totalApontamentosDia }
    };
  }, [entries, selectedDate, selectedShift, currentMonth, currentYear]);

  // Dados para o Gráfico Comparativo Capricornio vs Terceiros com filtro por escopo:
  // Dia, Mês ou Ano (Anual detalhado mostrando os 12 meses lado a lado)
  const comparativoPeriodoData = useMemo(() => {
    const diaFormatado = selectedDate ? selectedDate.split('-').reverse().join('/') : 'Dia Atual';
    const mesFormatado = currentMonth ? currentMonth.split('-').reverse().join('/') : 'Mês Atual';

    const getCleanSacas = (c: ProductionEntry): number => {
      let val = Number(c.qtddSacas);
      if (isNaN(val) || val <= 0) return 0;
      if (val > 1000000) {
        const s = String(val);
        const match = s.match(/^(\d{1,5})0{6,}\d*$/);
        return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
      }
      return Math.round(val);
    };

    if (graficoComparativoEscopo === 'dia') {
      return [
        {
          periodo: `Dia (${diaFormatado})`,
          'Capricornio': volumeSegregado.capricornio.dia,
          'Terceiros': volumeSegregado.terceiros.dia,
          total: volumeSegregado.consolidado.dia,
        },
      ];
    }
    if (graficoComparativoEscopo === 'mes') {
      return [
        {
          periodo: `Mês (${mesFormatado})`,
          'Capricornio': volumeSegregado.capricornio.mes,
          'Terceiros': volumeSegregado.terceiros.mes,
          total: volumeSegregado.consolidado.mes,
        },
      ];
    }
    // 'ano': comparativo anual detalhado mostrando todos os meses do ano lado a lado
    const meses = [
      { num: '01', label: 'Jan' },
      { num: '02', label: 'Fev' },
      { num: '03', label: 'Mar' },
      { num: '04', label: 'Abr' },
      { num: '05', label: 'Mai' },
      { num: '06', label: 'Jun' },
      { num: '07', label: 'Jul' },
      { num: '08', label: 'Ago' },
      { num: '09', label: 'Set' },
      { num: '10', label: 'Out' },
      { num: '11', label: 'Nov' },
      { num: '12', label: 'Dez' },
    ];

    return meses.map(m => {
      const ym = `${currentYear}-${m.num}`;
      const mEntries = entries.filter(e => e.data && e.data.startsWith(ym));
      const cap = Math.round(mEntries.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
      const terc = Math.round(mEntries.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0));
      return {
        periodo: m.label,
        'Capricornio': cap,
        'Terceiros': terc,
        total: cap + terc,
      };
    });
  }, [entries, volumeSegregado, graficoComparativoEscopo, selectedDate, currentMonth, currentYear]);

  // Effective entries based on operation filter for the charts & activity cards
  const effectiveEntries = useMemo(() => {
    if (dashboardOperacaoFilter === 'PROPRIA') {
      return entries.filter(e => !isTerceiroRecord(e));
    }
    if (dashboardOperacaoFilter === 'TERCEIRO') {
      return entries.filter(e => isTerceiroRecord(e));
    }
    return entries;
  }, [entries, dashboardOperacaoFilter]);

  // Apontamentos ativos no dia ou período selecionado (respeitando o turno se aplicável)
  const activePeriodEntries = useMemo(() => {
    let base = dateMode === 'dia'
      ? entries.filter(e => e.data === selectedDate)
      : entries.filter(e => e.data && e.data >= sortedDates.sStart && e.data <= sortedDates.sEnd);
    if (selectedShift !== 'ALL') {
      base = base.filter(e => normalizeShiftName(e.turno) === selectedShift);
    }
    return base;
  }, [entries, dateMode, selectedDate, sortedDates, selectedShift]);

  // Separação estrita de titularidade
  const capricornioActiveEntries = useMemo(() => {
    return activePeriodEntries.filter(e => !isTerceiroRecord(e));
  }, [activePeriodEntries]);

  const terceirosActiveEntries = useMemo(() => {
    return activePeriodEntries.filter(e => isTerceiroRecord(e));
  }, [activePeriodEntries]);

  const semIdentificacaoActiveEntries = useMemo(() => {
    return activePeriodEntries.filter(e => {
      const isCap = (e.tipoOperacao as string) === 'PROPRIO' || e.tipoOperacao === 'PROPRIA' || (!e.tipoOperacao && !e.clienteTerceiro);
      const isTerc = isTerceiroRecord(e);
      return !isCap && !isTerc;
    });
  }, [activePeriodEntries]);

  // Totais em sacas e kg consistentes
  const capPeriodSacas = useMemo(() => {
    return capricornioActiveEntries.reduce((acc, c) => acc + getCleanSacas(c), 0);
  }, [capricornioActiveEntries]);
  const capPeriodKg = capPeriodSacas * 60;

  const tercPeriodSacas = useMemo(() => {
    return terceirosActiveEntries.reduce((acc, c) => acc + getCleanSacas(c), 0);
  }, [terceirosActiveEntries]);
  const tercPeriodKg = tercPeriodSacas * 60;

  const totalConsolidadoPeriodSacas = capPeriodSacas + tercPeriodSacas;
  const totalConsolidadoPeriodKg = totalConsolidadoPeriodSacas * 60;

  const capPeriodShare = totalConsolidadoPeriodSacas > 0
    ? Number(((capPeriodSacas / totalConsolidadoPeriodSacas) * 100).toFixed(1))
    : 0;
  const tercPeriodShare = totalConsolidadoPeriodSacas > 0
    ? Number(((tercPeriodSacas / totalConsolidadoPeriodSacas) * 100).toFixed(1))
    : 0;

  // Clientes parceiros de terceiros no período ativo
  const tercClientsList = useMemo(() => {
    const set = new Set<string>();
    terceirosActiveEntries.forEach(e => {
      const cli = (e.clienteTerceiro || '').trim();
      if (cli) set.add(cli);
    });
    return Array.from(set).sort();
  }, [terceirosActiveEntries]);

  const tercClientSummaryCards = useMemo(() => {
    const map = new Map<string, { cliente: string; sacas: number; apontamentos: number }>();
    terceirosActiveEntries.forEach(e => {
      const cli = (e.clienteTerceiro || '').trim() || 'Terceiro Não Especificado';
      const sc = getCleanSacas(e);
      const item = map.get(cli) || { cliente: cli, sacas: 0, apontamentos: 0 };
      item.sacas += sc;
      item.apontamentos += 1;
      map.set(cli, item);
    });
    return Array.from(map.values())
      .map(item => ({
        ...item,
        kg: item.sacas * 60,
        share: tercPeriodSacas > 0 ? Number(((item.sacas / tercPeriodSacas) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.sacas - a.sacas);
  }, [terceirosActiveEntries, tercPeriodSacas]);

  // Filter entries for the selected day or period based on effective scope
  const dayEntries = useMemo(() => {
    if (dateMode === 'dia') {
      return effectiveEntries.filter(e => e.data === selectedDate);
    }
    return effectiveEntries.filter(e => e.data && e.data >= sortedDates.sStart && e.data <= sortedDates.sEnd);
  }, [effectiveEntries, dateMode, selectedDate, sortedDates]);

  // Aggregator helper for a specific activity or group of activities
  const getAggregatedData = (
    activityNames: string[],
    targetKey: string,
    title: string,
    category: string,
    themeColor: string,
    sourceEntries: ProductionEntry[] = dayEntries
  ): SectorCardData => {
    const isRecebimento = title === 'RECEBIMENTO';
    const isRepasse = title.includes('REPASSE');
    const isRebeneficioProd = title === 'REBENEFÍCIO (PRODUÇÃO)';
    const isStickersVdp = title.includes('STICKERS') || title.includes('VDP') || title.includes('TICKER');
    const isColetaVacuo = title.includes('COLETA') || title.includes('VÁCUO');
    const isRebeneficio = isRebeneficioProd || isRepasse || category === 'REBENEFÍCIO';

    const matched = sourceEntries.filter(e => {
      const actUpper = (e.atividade || '').toUpperCase();
      return activityNames.some(act => actUpper.includes(act.toUpperCase()));
    });

    const rawTargetCfg = sectorTargets[targetKey];
    // APENAS REBENEFÍCIO (PRODUÇÃO) TEM METAS. Demais setores operam sob demanda sem meta fixa.
    const hasTarget = isRebeneficioProd;

    const targetCfg: SectorTargetConfig = isRebeneficioProd
      ? (rawTargetCfg || {
          setor: category,
          atividade: title,
          horaInicio: '07:30',
          horaFim: '20:00',
          horaIntervalo: '00:00',
          metaPorHora: rebeneficioTarget.metaPorHora || 64,
          metaDiaria: rebeneficioTarget.metaDiaria || 800,
        })
      : {
          setor: category,
          atividade: title,
          horaInicio: rawTargetCfg?.horaInicio || '07:30',
          horaFim: rawTargetCfg?.horaFim || '17:30',
          horaIntervalo: rawTargetCfg?.horaIntervalo || '01:00',
          metaPorHora: 0,
          metaDiaria: 0,
        };

    if (matched.length === 0) {
      let emptyStatus = 'Sem Movimentação';
      if (isRepasse) emptyStatus = 'Sem Repasse (0 sc)';
      else if (isRecebimento) emptyStatus = 'Sem Recebimento';
      else if (isStickersVdp || isColetaVacuo) emptyStatus = 'Sem Movimentação';

      const metaDiariaToUse = isRebeneficioProd ? rebeneficioTarget.metaDiaria : 0;

      return {
        title,
        category,
        themeColor,
        producaoTotal: 0,
        qtddSacaHora: 0,
        horasComProd: '00:00',
        horasSemProd: '00:00',
        tempoParadaMinutos: 0,
        tempoParadaStr: '0 min',
        paradasNaoPlanejadasMinutos: 0,
        paradasNaoPlanejadasStr: '0 min',
        paradasCount: 0,
        motivosParadas: [],
        paradasPorTurno: [],
        colaboradores: 0,
        eficiencia: 0,
        hasTarget,
        targetConfig: targetCfg,
        targetAtingida: true,
        statusText: emptyStatus,
        statusType: 'neutral',
        detalhes: 'SEM MOVIMENTAÇÕES NO DIA',
        apontamentosCount: 0,
        clientes: [],
        metaDiaria: metaDiariaToUse,
        progressoMeta: 0,
      };
    }

    const rawProducaoTotal = matched.reduce((acc, curr) => acc + curr.qtddSacas, 0);
    const producaoTotal = rawProducaoTotal;

    let horasProdDec = 0;
    let horasSemProdDec = 0;
    let colaboradores = 0;

    if (isStickersVdp || isColetaVacuo) {
      // Fórmulas oficiais da planilha 'BOLETIM DIÁRIO DE PRODUÇÃO' para Embalagem:
      // Onde:
      // - $B$8: Data selecionada (filtrado em dayEntries)
      // - $C$8: Turno (removido a pedido do usuário: considera a produção geral de todo mundo no dia)
      // - $D$8: Jornada diária de trabalho disponível do setor / equipe
      // - $G$14:$G$6419: Horas com Produção
      //
      // EMBALAGEM (STICKERS/VDP):
      // Horas com produção = MÍNIMO($D$8; SOMASES(STICKERS) + SOMASES(VDP))
      // Horas sem produção = $D$8 - $K$14 (onde K14 é Horas com produção)
      //
      // EMBALAGEM (COLETA/VÁCUO):
      // Horas com produção = SOMASES(COLETA) + SOMASES(VÁCUO) (com teto em $D$8 conforme áudio)
      // Horas sem produção = $D$8 - Horas com produção
      const rawHorasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);

      // Determinação da Jornada Diária ($D$8):
      const entryWithJornada = matched.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00') ||
        dayEntries.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00');
      
      const shiftFromTarget = Math.max(0,
        timeToHours(targetCfg.horaFim || '17:30') -
        timeToHours(targetCfg.horaInicio || '07:30') -
        timeToHours(targetCfg.horaIntervalo || '01:00')
      );

      const jornadaD8 = entryWithJornada 
        ? timeToHours(entryWithJornada.jornadaTotal!) 
        : (shiftFromTarget > 0 ? shiftFromTarget : 8.8);

      horasProdDec = Math.min(jornadaD8, rawHorasProd);
      horasSemProdDec = Math.max(0, jornadaD8 - horasProdDec);
      
      // Setor unificado: como o setor e equipe são os mesmos, não duplica colaboradores por linha
      colaboradores = matched.length > 0 ? Math.max(...matched.map(m => m.numColab || 0), 1) : 0;
    } else {
      horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
      horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao), 0);
      colaboradores = matched.reduce((acc, curr) => acc + curr.numColab, 0);
    }

    const qtddSacaHora = horasProdDec > 0 ? Math.round(producaoTotal / horasProdDec) : 0;
    
    // Cálculo da Eficiência:
    // Para REBENEFÍCIO (Produção e Repasse): Fórmula oficial =SEERRO(E12 / ((E14 + F14) * 24 * ($L$8 / 3) * E16); 0)
    // Onde: E12 = Sacas; (E14+F14)*24 = Total Horas; $L$8 = Meta Rebenefício/Hora (padrão 64); E16 = Colaboradores
    let eficiencia = 0;
    if (isRebeneficio) {
      const metaHora = rebeneficioTarget.metaPorHora || 64;
      const metaPorColabHora = metaHora / 3;
      const denominadorEsperado = matched.reduce((acc, curr) => {
        const hProd = timeToHours(curr.horasProducao);
        const hSemProd = timeToHours(curr.horasSemProducao);
        let total = hProd + hSemProd;
        if (total === 0 && curr.jornadaTotal) {
          total = timeToHours(curr.jornadaTotal);
        }
        const colab = curr.numColab || 1;
        return acc + (total * metaPorColabHora * colab);
      }, 0);

      eficiencia = denominadorEsperado > 0 ? Math.round((producaoTotal / denominadorEsperado) * 100) : 0;
    } else {
      // Para demais setores, taxa de utilização de horas
      const totalJornada = horasProdDec + horasSemProdDec;
      eficiencia = totalJornada > 0 ? Math.min(100, Math.round((horasProdDec / totalJornada) * 100)) : 0;
    }
    
    const rawDetalhes = matched
      .map(m => m.detalhes)
      .filter(d => d && d !== '-' && d !== 'SEM MOVIMENTAÇÕES NO DIA')
      .join(' | ');
    const detalhes = rawDetalhes || 'SEM MOVIMENTAÇÕES NO DIA';

    const metaDiariaToUse = isRebeneficioProd ? rebeneficioTarget.metaDiaria : 0;

    let targetAtingida = true;
    let statusText = 'Operação Normal';
    let statusType: 'success' | 'warning' | 'danger' | 'neutral' | 'repasse' = 'success';

    if (isRecebimento) {
      // Recebimento NÃO TEM METAS
      targetAtingida = true;
      if (producaoTotal > 0) {
        statusText = `Recebido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
        statusType = 'success';
      } else {
        statusText = 'Sem Recebimento';
        statusType = 'neutral';
      }
    } else if (isRepasse) {
      if (producaoTotal > 0) {
        statusText = `Retrabalho (${producaoTotal.toLocaleString('pt-BR')} sc)`;
        statusType = 'repasse';
        targetAtingida = false;
      } else {
        statusText = 'Sem Repasse (0 sc)';
        statusType = 'neutral';
        targetAtingida = true;
      }
    } else if (isRebeneficioProd) {
      // ÚNICO SETOR COM META: REBENEFÍCIO (PRODUÇÃO)
      if (producaoTotal >= metaDiariaToUse && metaDiariaToUse > 0) {
        statusText = `Meta Atingida (${metaDiariaToUse.toLocaleString('pt-BR')} sc)`;
        statusType = 'success';
        targetAtingida = true;
      } else if (producaoTotal > 0 && metaDiariaToUse > 0 && producaoTotal < metaDiariaToUse) {
        const hasJust = rawDetalhes.trim().length >= 3;
        if (hasJust) {
          statusText = `Justificado (${producaoTotal.toLocaleString('pt-BR')}/${metaDiariaToUse.toLocaleString('pt-BR')} sc)`;
          statusType = 'warning';
        } else {
          statusText = `Abaixo da Meta (${producaoTotal.toLocaleString('pt-BR')}/${metaDiariaToUse.toLocaleString('pt-BR')} sc)`;
          statusType = 'danger';
        }
        targetAtingida = false;
      } else if (producaoTotal === 0) {
        statusText = 'Sem Movimentação';
        statusType = 'neutral';
        targetAtingida = true;
      }
    } else {
      // Demais setores NÃO TÊM METAS (Expedição, Embalagem - operam por demanda)
      targetAtingida = true;
      if (producaoTotal > 0) {
        statusText = `Atendido: ${producaoTotal.toLocaleString('pt-BR')} sc (Demanda)`;
        statusType = 'neutral';
      } else {
        statusText = 'Sem Movimentação';
        statusType = 'neutral';
      }
    }

    // Consolidação de Paradas do Setor / Atividade
    const stopsList: ProductionStopItem[] = [];
    const reasonsSet = new Set<string>();
    let tempoParadaMinutos = 0;
    let paradasNaoPlanejadasMinutos = 0;

    // Agrupamento de paradas por turno
    const shiftStopMap = new Map<string, { totalMins: number; unpMins: number; reasons: Set<string> }>();

    matched.forEach(e => {
      const sName = normalizeShiftName(e.turno);
      let shiftData = shiftStopMap.get(sName);
      if (!shiftData) {
        shiftData = { totalMins: 0, unpMins: 0, reasons: new Set<string>() };
        shiftStopMap.set(sName, shiftData);
      }

      if (e.paradas && Array.isArray(e.paradas) && e.paradas.length > 0) {
        e.paradas.forEach(p => {
          stopsList.push(p);
          const dur = p.durationMinutes || calculateStopDurationMinutes(p.startTime, p.endTime);
          tempoParadaMinutos += dur;
          shiftData!.totalMins += dur;
          if (p.type === 'Não Planejada') {
            paradasNaoPlanejadasMinutos += dur;
            shiftData!.unpMins += dur;
          }
          if (p.reason) {
            reasonsSet.add(p.reason.trim());
            shiftData!.reasons.add(p.reason.trim());
          }
        });
      } else {
        const hSem = timeToHours(e.horasSemProducao || '00:00');
        const mins = Math.round(hSem * 60);
        if (mins > 0 && e.motivoParada) {
          tempoParadaMinutos += mins;
          paradasNaoPlanejadasMinutos += mins;
          shiftData!.totalMins += mins;
          shiftData!.unpMins += mins;
          reasonsSet.add(e.motivoParada.trim());
          shiftData!.reasons.add(e.motivoParada.trim());
        }
      }
    });

    const paradasPorTurno = Array.from(shiftStopMap.entries())
      .filter(([_, data]) => data.totalMins > 0)
      .map(([sName, data]) => ({
        shiftName: sName,
        totalMinutos: data.totalMins,
        naoPlanejadasMinutos: data.unpMins,
        motivos: Array.from(data.reasons),
      }));

    const apontamentosCount = matched.length;
    const clientesList = Array.from(new Set(matched.map(m => m.clienteTerceiro).filter(Boolean))) as string[];
    const progressoMeta = (isRebeneficioProd && metaDiariaToUse > 0)
      ? Math.min(100, Math.round((producaoTotal / metaDiariaToUse) * 100)) 
      : 0;

    return {
      title,
      category,
      themeColor,
      producaoTotal,
      qtddSacaHora,
      horasComProd: hoursToTime(horasProdDec),
      horasSemProd: hoursToTime(horasSemProdDec),
      tempoParadaMinutos,
      tempoParadaStr: formatStopDuration(tempoParadaMinutos),
      paradasNaoPlanejadasMinutos,
      paradasNaoPlanejadasStr: formatStopDuration(paradasNaoPlanejadasMinutos),
      paradasCount: stopsList.length,
      motivosParadas: Array.from(reasonsSet),
      paradasPorTurno,
      colaboradores,
      eficiencia,
      hasTarget,
      targetConfig: targetCfg,
      targetAtingida,
      statusText,
      statusType,
      detalhes,
      apontamentosCount,
      clientes: clientesList,
      metaDiaria: metaDiariaToUse,
      progressoMeta,
    };
  };

  
  // Apontamentos do turno operacional selecionado (ou todos os turnos do dia se 'ALL')
  const activeShiftEntries = useMemo(() => {
    if (selectedShift === 'ALL') return dayEntries;
    return dayEntries.filter(e => normalizeShiftName(e.turno) === selectedShift);
  }, [dayEntries, selectedShift]);

  // Exactly 8 Activity Result Cards in requested order:
  // 1. Recebimento
  // 2. Rebenefício (PRODUÇÃO)
  // 3. Rebenefício (REPASSE)
  // 4. Embalagem (STICKERS/VDP)
  // 5. Expedição (PILHA SIMPLES)
  // 6. Expedição (ENSAQUE)
  // 7. Expedição (EMBARQUE)
  // 8. Embalagem (COLETA/VÁCUO)
  const sectorCards: SectorCardData[] = useMemo(() => [
    getAggregatedData(['RECEBIMENTO'], 'RECEBIMENTO', 'Recebimento', 'RECEBIMENTO', 'emerald', activeShiftEntries),
    getAggregatedData(['REBENEFÍCIO (PRODUÇÃO)'], 'REBENEFÍCIO (PRODUÇÃO)', 'Rebenefício (PRODUÇÃO)', 'REBENEFÍCIO', 'amber', activeShiftEntries),
    getAggregatedData(['REBENEFÍCIO (REPASSE)'], 'REBENEFÍCIO (REPASSE)', 'Rebenefício (REPASSE)', 'REBENEFÍCIO', 'rose', activeShiftEntries),
    getAggregatedData(['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'], 'EMBALAGEM (STICKERS / VDP)', 'Embalagem (STICKERS/VDP)', 'EMBALAGEM', 'purple', activeShiftEntries),
    getAggregatedData(['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'], 'EXPEDIÇÃO (PILHA SIMPLES)', 'Expedição (PILHA SIMPLES)', 'EXPEDIÇÃO', 'teal', activeShiftEntries),
    getAggregatedData(['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'], 'EXPEDIÇÃO (ENSAQUE)', 'Expedição (ENSAQUE)', 'EXPEDIÇÃO', 'teal', activeShiftEntries),
    getAggregatedData(['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'], 'EXPEDIÇÃO (EMBARQUE)', 'Expedição (EMBARQUE)', 'EXPEDIÇÃO', 'teal', activeShiftEntries),
    getAggregatedData(['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'], 'EMBALAGEM (COLETA / VÁCUO)', 'Embalagem (COLETA/VÁCUO)', 'EMBALAGEM', 'purple', activeShiftEntries),
  ], [activeShiftEntries, sectorTargets, rebeneficioTarget]);

  // Activity cards exclusivamente para a Capricórnio (Operação Própria)
  const sectorCardsCap: SectorCardData[] = useMemo(() => {
    const capDayEntries = activeShiftEntries.filter(e => e.tipoOperacao !== 'TERCEIRO');
    return [
      getAggregatedData(['RECEBIMENTO'], 'RECEBIMENTO', 'Recebimento', 'RECEBIMENTO', 'emerald', capDayEntries),
      getAggregatedData(['REBENEFÍCIO (PRODUÇÃO)'], 'REBENEFÍCIO (PRODUÇÃO)', 'Rebenefício (PRODUÇÃO)', 'REBENEFÍCIO', 'amber', capDayEntries),
      getAggregatedData(['REBENEFÍCIO (REPASSE)'], 'REBENEFÍCIO (REPASSE)', 'Rebenefício (REPASSE)', 'REBENEFÍCIO', 'rose', capDayEntries),
      getAggregatedData(['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'], 'EMBALAGEM (STICKERS / VDP)', 'Embalagem (STICKERS/VDP)', 'EMBALAGEM', 'purple', capDayEntries),
      getAggregatedData(['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'], 'EXPEDIÇÃO (PILHA SIMPLES)', 'Expedição (PILHA SIMPLES)', 'EXPEDIÇÃO', 'teal', capDayEntries),
      getAggregatedData(['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'], 'EXPEDIÇÃO (ENSAQUE)', 'Expedição (ENSAQUE)', 'EXPEDIÇÃO', 'teal', capDayEntries),
      getAggregatedData(['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'], 'EXPEDIÇÃO (EMBARQUE)', 'Expedição (EMBARQUE)', 'EXPEDIÇÃO', 'teal', capDayEntries),
      getAggregatedData(['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'], 'EMBALAGEM (COLETA / VÁCUO)', 'Embalagem (COLETA/VÁCUO)', 'EMBALAGEM', 'purple', capDayEntries),
    ];
  }, [activeShiftEntries, sectorTargets, rebeneficioTarget]);

  // Total daily volume
  const volumeDiaTotal = useMemo(() => {
    return sectorCards.reduce((acc, curr) => acc + curr.producaoTotal, 0);
  }, [sectorCards]);

  // Dynamic Monthly productivity breakdown calculated purely from real entries
  const monthlyBreakdown = useMemo(() => {
    const currentMonthStr = (selectedDate || '').slice(0, 7);
    const monthEntries = effectiveEntries.filter(e => !currentMonthStr || e.data.startsWith(currentMonthStr));

    const sectorsMap = [
      { setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', match: ['RECEBIMENTO'] },
      { setor: 'REBENEFÍCIO', atividade: 'PRODUÇÃO', match: ['REBENEFÍCIO (PRODUÇÃO)'] },
      { setor: 'REBENEFÍCIO', atividade: 'REPASSE', match: ['REBENEFÍCIO (REPASSE)'] },
      { setor: 'EMBALAGEM', atividade: 'STICKERS / VDP', match: ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'] },
      { setor: 'EXPEDIÇÃO', atividade: 'PILHA SIMPLES', match: ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'] },
      { setor: 'EXPEDIÇÃO', atividade: 'ENSAQUE', match: ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'] },
      { setor: 'EXPEDIÇÃO', atividade: 'EMBARQUE', match: ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'] },
      { setor: 'EMBALAGEM', atividade: 'COLETA / VÁCUO', match: ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'] },
    ];

    return sectorsMap.map(s => {
      const matched = monthEntries.filter(e => {
        const actUpper = (e.atividade || '').toUpperCase();
        return s.match.some(m => actUpper.includes(m.toUpperCase()));
      });
      const quantidade = matched.reduce((acc, curr) => acc + curr.qtddSacas, 0);
      return {
        setor: s.setor,
        atividade: s.atividade,
        quantidade,
      };
    });
  }, [effectiveEntries, selectedDate]);

  const totalMensalAcumulado = useMemo(() => {
    return monthlyBreakdown.reduce((acc, curr) => acc + curr.quantidade, 0);
  }, [monthlyBreakdown]);

  // Chart 1: Daily Volume per Sector in Exact Order
  const dailyChartData = useMemo(() => [
    { name: 'RECEBIMENTO', volume: sectorCards[0]?.producaoTotal || 0 },
    { name: 'REBENEFÍCIO (PROD.)', volume: sectorCards[1]?.producaoTotal || 0 },
    { name: 'REBENEFÍCIO (REPASSE)', volume: sectorCards[2]?.producaoTotal || 0 },
    { name: 'EMBALAGEM (STICKERS/VDP)', volume: sectorCards[3]?.producaoTotal || 0 },
    { name: 'EXPEDIÇÃO (PILHA SIMPLES)', volume: sectorCards[4]?.producaoTotal || 0 },
    { name: 'EXPEDIÇÃO (ENSAQUE)', volume: sectorCards[5]?.producaoTotal || 0 },
    { name: 'EXPEDIÇÃO (EMBARQUE)', volume: sectorCards[6]?.producaoTotal || 0 },
    { name: 'EMBALAGEM (COLETA/VÁCUO)', volume: sectorCards[7]?.producaoTotal || 0 },
  ], [sectorCards]);

  // Chart 2: Dynamic Podium of the Week (with REPASSE plotted negatively below zero)
  const { podiumWeeklyData, podiumXDomain } = useMemo(() => {
    const { rows } = getWeeklyMatrixFromEntries(effectiveEntries, selectedDate);
    const mapped = rows.map(r => {
      const isRepasse = r.setor.toUpperCase().includes('REPASSE');
      const volumeVal = isRepasse && r.total > 0 ? -Math.abs(r.total) : r.total;
      return {
        name: r.setor,
        volume: volumeVal,
        rawVolume: r.total,
        isRepasse,
      };
    });

    // Sort descending: highest positive volume at top, 0 in middle, negative rework (Repasse) at the bottom
    mapped.sort((a, b) => b.volume - a.volume);

    const minVol = Math.min(0, ...mapped.map(m => m.volume));
    const maxVol = Math.max(0, ...mapped.map(m => m.volume));

    // Dynamic rightward expansion: provides 20-30% buffer so labels are never cut off
    const stepRight = maxVol > 5000 ? 500 : maxVol > 1000 ? 200 : maxVol > 500 ? 100 : 50;
    const targetMax = Math.max(maxVol * 1.25, maxVol + stepRight);
    const xMax = Math.max(200, Math.ceil(targetMax / stepRight) * stepRight);

    // Dynamic negative domain floor for Repasse (< 0) with buffer for negative labels
    let xMin = 0;
    if (minVol < 0) {
      const absMin = Math.abs(minVol);
      const stepLeft = absMin > 5000 ? 500 : absMin > 1000 ? 200 : absMin > 500 ? 100 : 50;
      const targetMin = Math.max(absMin * 1.30, absMin + stepLeft);
      xMin = -Math.max(100, Math.ceil(targetMin / stepLeft) * stepLeft);
    }

    return {
      podiumWeeklyData: mapped,
      podiumXDomain: [xMin, xMax] as [number, number],
    };
  }, [effectiveEntries, selectedDate]);

  // Chart 3: Rebenefício Daily Target vs Production vs Repasse throughout the month
  const { rebeneficioLineData, maxProducaoVal } = useMemo(() => {
    const monthStr = (selectedDate || '').slice(0, 7);
    const list = getMonthlyRebeneficioFromEntries(effectiveEntries, monthStr, rebeneficioTarget.metaDiaria);
    let maxProd = 0;
    const mapped = list.map(item => {
      if (item.producao > maxProd) maxProd = item.producao;
      return {
        dia: item.dia.slice(0, 5),
        producao: item.producao,
        repasse: item.repasse,
        meta: item.metaDiaria,
      };
    });
    return { rebeneficioLineData: mapped, maxProducaoVal: maxProd };
  }, [effectiveEntries, selectedDate, rebeneficioTarget.metaDiaria]);

  const yMaxRebeneficio = useMemo(() => {
    const highest = Math.max(rebeneficioTarget.metaDiaria, maxProducaoVal);
    return Math.max(1000, Math.ceil(highest / 100) * 100);
  }, [maxProducaoVal, rebeneficioTarget.metaDiaria]);

  const yTicksRebeneficio = useMemo(() => {
    const ticks: number[] = [];
    const max = yMaxRebeneficio;
    for (let i = 0; i <= max; i += 200) {
      ticks.push(i);
    }
    return ticks;
  }, [yMaxRebeneficio]);

  const formattedMonthYear = useMemo(() => {
    try {
      const parts = (selectedDate || '').split('-');
      if (parts.length >= 2) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = new Date(y, m, 1);
        const mesExtenso = d.toLocaleDateString('pt-BR', { month: 'long' });
        return `${mesExtenso.charAt(0).toUpperCase() + mesExtenso.slice(1)} de ${y}`;
      }
      return 'Mês Atual';
    } catch {
      return 'Mês Atual';
    }
  }, [selectedDate]);

  // Métricas Consolidadas Globais do Dia para o Dashboard
  const dailyOverallMetrics = useMemo(() => {
    const totalSacas = dayEntries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
    const totalHorasProdDec = dayEntries.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
    const totalHorasSemProdDec = dayEntries.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao), 0);
    const totalColab = dayEntries.reduce((acc, curr) => acc + (curr.numColab || 0), 0);

    const mediaSacasPorHora = totalHorasProdDec > 0 ? Math.round(totalSacas / totalHorasProdDec) : 0;
    const totalJornada = totalHorasProdDec + totalHorasSemProdDec;
    const taxaUtilizacaoGeral = totalJornada > 0 ? Math.min(100, Math.round((totalHorasProdDec / totalJornada) * 100)) : 0;

    return {
      totalSacas,
      totalHorasProd: hoursToTime(totalHorasProdDec),
      totalHorasSemProd: hoursToTime(totalHorasSemProdDec),
      totalColab,
      mediaSacasPorHora,
      taxaUtilizacaoGeral,
      countEntries: dayEntries.length
    };
  }, [dayEntries]);



  // Lista de Guias e Clientes do Dia (respeitando o turno filtrado)
  const dailyClientsAndGuides = useMemo(() => {
    const metaPorColabHora = (rebeneficioTarget.metaPorHora || 64) / 3;
    return activeShiftEntries.filter(e => (e.qtddSacas > 0 || e.numGuia || e.detalhes)).map(e => {
      const hProd = timeToHours(e.horasProducao);
      const hSemProd = timeToHours(e.horasSemProducao);
      const total = hProd + hSemProd;
      const scHora = e.sacasPorHora ?? (hProd > 0 ? Math.round(e.qtddSacas / hProd) : 0);
      const util = e.taxaUtilizacao ?? (total > 0 ? Math.min(100, Math.round((hProd / total) * 100)) : 0);

      const isReben = (e.setor || '').toUpperCase() === 'REBENEFÍCIO' || (e.atividade || '').toUpperCase().includes('REBENEFÍCIO');
      let valorEficienciaOuUtil = util;
      let isEficiencia = false;
      if (isReben) {
        const colab = e.numColab || 1;
        const den = total * metaPorColabHora * colab;
        if (den > 0) {
          valorEficienciaOuUtil = Math.round((e.qtddSacas / den) * 100);
          isEficiencia = true;
        }
      }

      return {
        id: e.id,
        data: e.data,
        guia: e.numGuia || 'N/A',
        tipoOperacao: e.tipoOperacao || 'PROPRIA',
        clienteTerceiro: e.clienteTerceiro || '',
        atividade: e.atividade,
        setor: e.setor,
        qtddSacas: e.qtddSacas,
        horasProd: e.horasProducao,
        horasSemProd: e.horasSemProducao,
        numColab: e.numColab,
        sacasPorHora: scHora,
        taxaUtilizacao: util,
        valorEficienciaOuUtil,
        isEficiencia,
        detalhes: e.detalhes || 'SEM DETALHES',
        motivoParada: e.motivoParada
      };
    });
  }, [activeShiftEntries, rebeneficioTarget.metaPorHora]);

  // Movimentações da Capricórnio (Operação Própria)
  const capricornioMovements = useMemo(() => {
    return dailyClientsAndGuides.filter(e => !isTerceiroRecord(e));
  }, [dailyClientsAndGuides]);

  const filteredCapMovements = useMemo(() => {
    if (!capSearchQuery.trim()) return capricornioMovements;
    const q = capSearchQuery.toLowerCase();
    return capricornioMovements.filter(m => 
      (m.atividade || '').toLowerCase().includes(q) ||
      (m.guia || '').toLowerCase().includes(q) ||
      (m.detalhes || '').toLowerCase().includes(q) ||
      (m.data || '').toLowerCase().includes(q)
    );
  }, [capricornioMovements, capSearchQuery]);

  // Movimentações de Terceiros (Prestação de Serviços sem omissões)
  const terceirosMovements = useMemo(() => {
    return dailyClientsAndGuides.filter(e => isTerceiroRecord(e));
  }, [dailyClientsAndGuides]);

  const filteredTercMovements = useMemo(() => {
    let list = terceirosMovements;
    if (tercSelectedClient !== 'TODOS') {
      list = list.filter(m => (m.clienteTerceiro || '').trim().toLowerCase() === tercSelectedClient.trim().toLowerCase());
    }
    if (tercSearchQuery.trim()) {
      const q = tercSearchQuery.toLowerCase();
      list = list.filter(m =>
        (m.clienteTerceiro || '').toLowerCase().includes(q) ||
        (m.atividade || '').toLowerCase().includes(q) ||
        (m.guia || '').toLowerCase().includes(q) ||
        (m.detalhes || '').toLowerCase().includes(q) ||
        (m.data || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [terceirosMovements, tercSelectedClient, tercSearchQuery]);

  // Análise de Motivos de Paradas do Dia (respeitando o turno ativo)
  const dailyStoppages = useMemo(() => {
    const map: Record<string, { motivo: string; horasDec: number; count: number }> = {};
    let totalIdleDec = 0;

    activeShiftEntries.forEach(e => {
      const idleDec = timeToHours(e.horasSemProducao);
      if (idleDec > 0 || e.motivoParada) {
        const reason = e.motivoParada?.trim() || 'Parada Operacional / Intervalo';
        totalIdleDec += idleDec;
        if (!map[reason]) {
          map[reason] = { motivo: reason, horasDec: 0, count: 0 };
        }
        map[reason].horasDec += idleDec;
        map[reason].count += 1;
      }
    });

    const list = Object.values(map).map(item => ({
      motivo: item.motivo,
      horasFormatadas: hoursToTime(item.horasDec),
      horasDec: item.horasDec,
      count: item.count,
      percentual: totalIdleDec > 0 ? Math.round((item.horasDec / totalIdleDec) * 100) : 0
    }));

    list.sort((a, b) => b.horasDec - a.horasDec);
    return {
      list,
      totalIdleHours: hoursToTime(totalIdleDec),
      totalIdleDec,
      hasStoppages: list.length > 0
    };
  }, [activeShiftEntries]);

  // Agrupamento de Paradas Reais Integradas por Setor Operacional (Item 3)
  const sectorStoppagesSummary = useMemo(() => {
    const map = new Map<string, {
      setor: string;
      totalMinutos: number;
      totalDec: number;
      unplannedMinutos: number;
      plannedMinutos: number;
      motivos: Set<string>;
      items: Array<{
        id: string;
        atividade: string;
        shiftName: string;
        tempo: string;
        durationMinutes: number;
        type?: string;
        motivo: string;
      }>;
    }>();

    dailyConsolidated.stoppages.realStoppages.forEach(s => {
      const dur = s.durationMinutes || Math.round(s.tempoDec * 60);
      if (dur <= 0 && s.tempoDec <= 0) return;
      const setorKey = (s.setor || 'OPERACIONAL').toUpperCase();
      const entry = map.get(setorKey) || {
        setor: setorKey,
        totalMinutos: 0,
        totalDec: 0,
        unplannedMinutos: 0,
        plannedMinutos: 0,
        motivos: new Set<string>(),
        items: [],
      };
      entry.totalMinutos += dur;
      entry.totalDec += s.tempoDec;
      if (s.type === 'Planejada') {
        entry.plannedMinutos += dur;
      } else {
        entry.unplannedMinutos += dur;
      }
      if (s.motivo) entry.motivos.add(s.motivo);
      entry.items.push({
        id: s.id,
        atividade: s.atividade,
        shiftName: s.shiftName,
        tempo: s.tempo,
        durationMinutes: dur,
        type: s.type,
        motivo: s.motivo,
      });
      map.set(setorKey, entry);
    });

    return Array.from(map.values()).sort((a, b) => b.totalMinutos - a.totalMinutos);
  }, [dailyConsolidated.stoppages.realStoppages]);

  // Lista de Atividades Disponíveis para o Gráfico Analítico Customizável (Item 7)
  const availableActivitiesForAnalitico = useMemo(() => {
    const defaultList = [
      'RECEBIMENTO',
      'REBENEFÍCIO (PRODUÇÃO)',
      'REBENEFÍCIO (REPASSE)',
      'EMBALAGEM (STICKERS / VDP)',
      'EXPEDIÇÃO (PILHA SIMPLES)',
      'EXPEDIÇÃO (ENSAQUE)',
      'EXPEDIÇÃO (EMBARQUE)',
      'EMBALAGEM (COLETA / VÁCUO)',
    ];
    const set = new Set<string>(defaultList);
    entries.forEach(e => {
      if (e.atividade && e.atividade.trim()) set.add(e.atividade.trim());
    });
    return Array.from(set);
  }, [entries]);

  // Agregação Diária Cronológica para o Gráfico Analítico (Item 7)
  const analiticoSortedDates = useMemo(() => {
    if (analiticoStartDate <= analiticoEndDate) return { start: analiticoStartDate, end: analiticoEndDate };
    return { start: analiticoEndDate, end: analiticoStartDate };
  }, [analiticoStartDate, analiticoEndDate]);

  const analiticoData = useMemo(() => {
    const startD = parseDateSafe(analiticoSortedDates.start);
    const endD = parseDateSafe(analiticoSortedDates.end);

    const dates: string[] = [];
    const cur = new Date(startD);
    let count = 0;
    while (cur <= endD && count < 120) {
      const yr = cur.getFullYear();
      const mo = String(cur.getMonth() + 1).padStart(2, '0');
      const da = String(cur.getDate()).padStart(2, '0');
      dates.push(`${yr}-${mo}-${da}`);
      cur.setDate(cur.getDate() + 1);
      count++;
    }

    let totalPeriodoSacas = 0;
    let capPeriodoSacas = 0;
    let tercPeriodoSacas = 0;
    let totalApontamentos = 0;
    let picoSacas = 0;
    let picoData = '';

    const chartPoints = dates.map(dayStr => {
      let dayList = entries.filter(e => e.data === dayStr);

      if (analiticoTurno !== 'ALL') {
        dayList = dayList.filter(e => normalizeShiftName(e.turno) === analiticoTurno);
      }

      if (analiticoAtividade !== 'ALL') {
        const targetAct = analiticoAtividade.toUpperCase();
        dayList = dayList.filter(e => {
          const act = (e.atividade || '').toUpperCase();
          if (targetAct.includes('STICKERS') || targetAct.includes('VDP')) {
            return act.includes('STICKERS') || act.includes('VDP') || act.includes('TICKER');
          }
          if (targetAct.includes('COLETA') || targetAct.includes('VÁCUO')) {
            return act.includes('COLETA') || act.includes('VÁCUO');
          }
          if (targetAct.includes('PILHA SIMPLES')) {
            return act.includes('PILHA SIMPLES');
          }
          if (targetAct.includes('ENSAQUE')) {
            return act.includes('ENSAQUE') || act.includes('PACKING');
          }
          if (targetAct.includes('EMBARQUE')) {
            return act.includes('EMBARQUE') || act.includes('BOX');
          }
          if (targetAct.includes('REPASSE')) {
            return act.includes('REPASSE');
          }
          if (targetAct.includes('PRODUÇÃO') || targetAct === 'REBENEFÍCIO') {
            return act.includes('PRODUÇÃO') || (act === 'REBENEFÍCIO' && !act.includes('REPASSE'));
          }
          return act === targetAct;
        });
      }

      const capSacas = dayList.filter(e => !isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
      const tercSacas = dayList.filter(e => isTerceiroRecord(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
      const dayTotal = capSacas + tercSacas;

      capPeriodoSacas += capSacas;
      tercPeriodoSacas += tercSacas;
      totalPeriodoSacas += dayTotal;
      totalApontamentos += dayList.length;

      if (dayTotal > picoSacas) {
        picoSacas = dayTotal;
        picoData = dayStr;
      }

      const parts = dayStr.split('-');
      const diaFormatado = parts.length === 3 ? `${parts[2]}/${parts[1]}` : dayStr;

      return {
        data: dayStr,
        diaFormatado,
        capricornio: capSacas,
        terceiros: tercSacas,
        total: dayTotal,
      };
    });

    const daysCount = Math.max(1, chartPoints.length);
    const mediaDiaria = Math.round(totalPeriodoSacas / daysCount);

    return {
      chartPoints,
      totalPeriodoSacas,
      totalPeriodoKg: totalPeriodoSacas * 60,
      capPeriodoSacas,
      tercPeriodoSacas,
      capShare: totalPeriodoSacas > 0 ? Number(((capPeriodoSacas / totalPeriodoSacas) * 100).toFixed(1)) : 0,
      tercShare: totalPeriodoSacas > 0 ? Number(((tercPeriodoSacas / totalPeriodoSacas) * 100).toFixed(1)) : 0,
      mediaDiaria,
      totalApontamentos,
      picoSacas,
      picoData: picoData ? formatDateBR(picoData) : '-',
    };
  }, [entries, analiticoSortedDates, analiticoAtividade, analiticoTurno]);


  return (
    <div className="space-y-6 sm:space-y-7">
      {/* 1. SELEÇÃO DO TIPO DE RELATÓRIO E 2. SELEÇÃO DE DATA OU INTERVALO */}
      <Card className="p-3.5 sm:p-5 text-white rounded-2xl shadow-lg bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-700">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-3">
            {/* 1. SELETOR VISÍVEL DO TIPO DE RELATÓRIO */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                Modalidade:
              </span>
              <div className="inline-flex rounded-xl p-1 bg-slate-950/90 border border-slate-800 shadow-inner gap-1">
                <button
                  type="button"
                  onClick={() => setDateMode('dia')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    dateMode === 'dia'
                      ? 'bg-emerald-600 text-white shadow-md font-black'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                  title="Consultar movimentações de uma data específica"
                >
                  <Calendar size={14} />
                  <span>Relatório Diário</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDateMode('periodo')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    dateMode === 'periodo'
                      ? 'bg-emerald-600 text-white shadow-md font-black'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                  title="Selecionar um intervalo livre de datas com calendário interativo"
                >
                  <CalendarRange size={14} />
                  <span>Relatório por Período</span>
                </button>
              </div>
            </div>

            {/* 2. SELEÇÃO DE DATA OU INTERVALO */}
            {dateMode === 'dia' ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Seletor Individual de Data */}
                <div className="flex items-center rounded-xl p-1 gap-1 shadow-inner bg-slate-950/90 border border-emerald-500/50">
                  {onDateChange && (
                    <button
                      type="button"
                      onClick={handlePrevDay}
                      title="Dia Anterior"
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                    </button>
                  )}

                  <div
                    onClick={handleOpenDatePicker}
                    className="flex items-center cursor-pointer group/date px-1.5"
                    title="Clique para abrir o calendário e selecionar uma data"
                  >
                    <input
                      ref={dateInputRef}
                      type="date"
                      value={selectedDate}
                      onClick={e => e.stopPropagation()}
                      onChange={e => {
                        const val = e.target.value;
                        if (!val) return;
                        if (onDateChange) onDateChange(val);
                      }}
                      className="bg-transparent text-xs font-black text-emerald-300 font-mono py-0.5 border-none outline-none cursor-pointer [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-90 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 hover:text-emerald-200 transition-colors"
                    />
                  </div>

                  {onDateChange && (
                    <button
                      type="button"
                      onClick={handleNextDay}
                      title="Próximo Dia"
                      className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <ChevronRight size={14} />
                    </button>
                  )}

                  {onDateChange && (
                    <button
                      type="button"
                      onClick={handleToday}
                      title="Ir para Hoje"
                      className="text-[11px] font-bold px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                    >
                      Hoje
                    </button>
                  )}
                </div>

                {/* Filtro Mês */}
                <div className="flex items-center gap-1.5 bg-slate-950/90 border border-emerald-500/50 rounded-xl px-2.5 py-1.5 shadow-inner">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Mês:</span>
                  <select
                    value={selectedMonth}
                    onChange={e => handleMonthFilterChange(e.target.value)}
                    className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                  >
                    {MONTHS_LIST.map(m => (
                      <option key={m.value} value={m.value} className="bg-slate-900 text-white">
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filtro Ano */}
                <div className="flex items-center gap-1.5 bg-slate-950/90 border border-emerald-500/50 rounded-xl px-2.5 py-1.5 shadow-inner">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Ano:</span>
                  <select
                    value={selectedYear}
                    onChange={e => handleYearFilterChange(e.target.value)}
                    className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                  >
                    {availableYears.map(yr => (
                      <option key={yr} value={yr} className="bg-slate-900 text-white">
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filtro Turnos (Cabeçalho do Boletim Diário) */}
                <div className="flex items-center gap-1.5 bg-slate-950/90 border border-emerald-500/50 rounded-xl px-2.5 py-1.5 shadow-inner">
                  <Clock size={12} className="text-emerald-400" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Turno:</span>
                  <select
                    aria-label="Filtro de Turnos do Boletim Diário"
                    value={selectedShift}
                    onChange={e => setSelectedShift(e.target.value)}
                    className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todos os Turnos</option>
                    {availableShiftsForSelect.map(s => (
                      <option key={s} value={s} className="bg-slate-900 text-white">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Filtro Turnos no modo período */}
                <div className="flex items-center gap-1.5 bg-slate-950/90 border border-emerald-500/50 rounded-xl px-2.5 py-1.5 shadow-inner">
                  <Clock size={12} className="text-emerald-400" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Turno:</span>
                  <select
                    aria-label="Filtro de Turnos no Período"
                    value={selectedShift}
                    onChange={e => setSelectedShift(e.target.value)}
                    className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                  >
                    <option value="ALL" className="bg-slate-900 text-white">Todos os Turnos</option>
                    {availableShiftsForSelect.map(s => (
                      <option key={s} value={s} className="bg-slate-900 text-white">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                {/* Botão de Intervalo com Abertura do Calendário Interativo */}
                <button
                  type="button"
                  onClick={() => setIsRangeCalendarOpen(true)}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/90 border-2 border-emerald-500/70 hover:border-emerald-400 text-left transition-all group cursor-pointer shadow-inner active:scale-95"
                  title="Clique para abrir o calendário interativo de seleção de período"
                >
                  <div className="p-1.5 rounded-lg bg-emerald-600/30 text-emerald-300 group-hover:bg-emerald-600/50 transition-colors">
                    <CalendarRange size={16} />
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-tight">
                      Período Selecionado
                    </span>
                    <span className="text-xs sm:text-sm font-black font-mono text-emerald-300 flex items-center gap-1">
                      {formatDateBR(sortedDates.sStart)} até {formatDateBR(sortedDates.sEnd)}
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 ml-1">
                        {(() => {
                          const dStart = parseDateSafe(sortedDates.sStart);
                          const dEnd = parseDateSafe(sortedDates.sEnd);
                          const diffTime = Math.abs(dEnd.getTime() - dStart.getTime());
                          const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
                          return `${diffDays} dia${diffDays > 1 ? 's' : ''}`;
                        })()}
                      </span>
                    </span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 group-hover:text-emerald-300 underline ml-2">
                    Alterar
                  </span>
                </button>

                {/* Atalhos rápidos de intervalo */}
                <div className="hidden sm:flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const today = getSafeLocalDateStr();
                      const d7 = new Date();
                      d7.setDate(d7.getDate() - 6);
                      setStartDate(getSafeLocalDateStr(d7));
                      setEndDate(today);
                    }}
                    className="px-2 py-1 rounded text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    7 dias
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = getSafeLocalDateStr();
                      const d15 = new Date();
                      d15.setDate(d15.getDate() - 14);
                      setStartDate(getSafeLocalDateStr(d15));
                      setEndDate(today);
                    }}
                    className="px-2 py-1 rounded text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    15 dias
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = getSafeLocalDateStr();
                      const d30 = new Date();
                      d30.setDate(d30.getDate() - 29);
                      setStartDate(getSafeLocalDateStr(d30));
                      setEndDate(today);
                    }}
                    className="px-2 py-1 rounded text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    30 dias
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      const y = now.getFullYear();
                      const m = now.getMonth();
                      const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
                      const lastDay = new Date(y, m + 1, 0).getDate();
                      const last = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
                      setStartDate(first);
                      setEndDate(last);
                    }}
                    className="px-2 py-1 rounded text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Mês Atual
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Ações e Metas */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Meta Rebenefício / Dia */}
            <div className="h-14 px-3 py-1.5 rounded-xl text-center bg-slate-800/90 border border-slate-700 flex flex-col justify-center min-w-[130px]">
              <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold flex items-center justify-center gap-1">
                <Target size={10} className="text-emerald-400" /> Meta Rebenefício/Dia
              </span>
              <span className="text-sm sm:text-base font-black text-emerald-400 font-mono mt-0.5">
                {rebeneficioTarget.metaDiaria} <span className="text-[10px] font-normal text-slate-400">sacas</span>
              </span>
            </div>

            {/* Fechamento Diário Executivo em 1 Clique */}
            {onOpenFechamentoModal && (
              <button
                type="button"
                onClick={onOpenFechamentoModal}
                className="h-14 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md bg-teal-600 hover:bg-teal-500 active:bg-teal-700 text-white flex items-center gap-2 transition-all cursor-pointer border border-teal-400/50 active:scale-95 group"
                title="Abrir Fechamento Diário Executivo em 1 Clique (WhatsApp / PDF / Excel)"
              >
                <div className="p-1.5 rounded-lg bg-teal-700/60 text-white group-hover:bg-teal-600 transition-colors">
                  <CalendarCheck size={16} />
                </div>
                <div className="text-left flex flex-col justify-center leading-tight">
                  <span className="text-[9px] uppercase tracking-wider text-teal-200 font-bold">1 Clique</span>
                  <span className="text-xs font-black text-white">Fechamento Diário</span>
                </div>
              </button>
            )}

            {/* Botão de Exportar Relatório Oficial (Boletim Diário vs Boletim por Período) */}
            <button
              type="button"
              onClick={handleExportBoletimPDF}
              className="h-14 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white flex items-center gap-2 transition-all cursor-pointer border border-emerald-400/50 active:scale-95 group"
              title={dateMode === 'dia' ? "Gerar e Baixar Boletim Diário em PDF Oficial" : "Gerar e Baixar Boletim de Movimentação por Período em PDF Oficial"}
            >
              <div className="p-1.5 rounded-lg bg-emerald-700/60 text-white group-hover:bg-emerald-600 transition-colors">
                <FileText size={16} />
              </div>
              <div className="text-left flex flex-col justify-center leading-tight">
                <span className="text-[9px] uppercase tracking-wider text-emerald-200 font-bold">Relatório Oficial</span>
                <span className="text-xs font-black text-white">
                  {dateMode === 'dia' ? 'Boletim Diário' : 'Boletim por Período'}
                </span>
              </div>
              <Download size={14} className="text-emerald-200 ml-0.5" />
            </button>
          </div>
        </div>
      </Card>

      {/* Quick Operation Scope Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 p-2 sm:p-2.5 rounded-xl border border-slate-700/80 shadow-md">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase text-slate-300 flex items-center gap-1.5 pl-1 tracking-wide">
            <Layers size={14} className="text-emerald-400" />
            Escopo da Análise:
          </span>
          <div className="flex flex-wrap items-center bg-slate-950/90 p-1 rounded-lg border border-slate-800 gap-1 shadow-inner">
            <button
              type="button"
              onClick={() => setDashboardOperacaoFilter('ALL')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                dashboardOperacaoFilter === 'ALL'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Globe size={13} />
              <span>Geral Consolidado</span>
            </button>

            <button
              type="button"
              onClick={() => setDashboardOperacaoFilter('PROPRIA')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                dashboardOperacaoFilter === 'PROPRIA'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Building2 size={13} />
              <span>Capricornio (Própria)</span>
            </button>

            <button
              type="button"
              onClick={() => setDashboardOperacaoFilter('TERCEIRO')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                dashboardOperacaoFilter === 'TERCEIRO'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Users size={13} />
              <span>Terceiros (Parceiros)</span>
            </button>
          </div>
        </div>

        
        {/* Seletor Operacional de Turno (Source of Truth: Registros Diários da Data) */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-700/60">
          <span className="text-xs font-black uppercase text-slate-300 flex items-center gap-1.5 pl-1 tracking-wide">
            <Clock size={14} className="text-emerald-400" />
            Turno:
          </span>
          <select
            aria-label="Seletor de Turno Operacional"
            value={selectedShift}
            onChange={e => setSelectedShift(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 text-xs font-bold font-mono text-emerald-300 border border-slate-700 hover:border-emerald-500/70 focus:outline-none focus:border-emerald-400 cursor-pointer shadow-inner"
          >
            <option value="ALL" className="bg-slate-900 text-white">
              Todos os Turnos ({dailyConsolidated.shifts.length > 0 ? dailyConsolidated.shifts.length : 1} ativos)
            </option>
            {availableShiftsForSelect.map(s => {
              const matchShift = dailyConsolidated.shifts.find(ds => ds.shiftName === s);
              const vol = matchShift ? ` (${matchShift.volume.toLocaleString('pt-BR')} sc)` : '';
              return (
                <option key={s} value={s} className="bg-slate-900 text-white">
                  {s}{vol}
                </option>
              );
            })}
          </select>
        </div>

        <div className="text-[11px] font-mono text-slate-400 pr-1 hidden lg:block">
          {dashboardOperacaoFilter === 'ALL' && 'Visualizando total consolidado de todas as operações'}
          {dashboardOperacaoFilter === 'PROPRIA' && 'Visualizando exclusivamente operações próprias da Empresa Capricornio'}
          {dashboardOperacaoFilter === 'TERCEIRO' && 'Visualizando exclusivamente prestação de serviços para Terceiros'}
        </div>
      </div>



      {/* 3. RESUMO GERAL DAS MOVIMENTAÇÕES (Consolidado, Capricórnio e Terceiros com Sacas e Kg) */}
      <div className="space-y-3">
        {/* 3 Cards de Volumes com Sacas e Kg */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Card Total Consolidado (100% Sólido e Opaco) */}
          <div 
            onClick={() => {
              setDashboardOperacaoFilter('ALL');
              openVolumeBreakdownModal('mes', 'ALL', 'Total Consolidado - Volume Geral');
            }}
            className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer text-white ${
              dashboardOperacaoFilter === 'ALL'
                ? 'bg-[#064e3b] border-emerald-400 ring-2 ring-emerald-500/50 shadow-lg'
                : 'bg-[#093528] border-emerald-600/70 hover:border-emerald-400 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#0b634b]">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#042f24] text-emerald-400 border border-emerald-500">
                  <Layers size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                    Total Consolidado
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#042f24] text-emerald-300 border border-emerald-600 font-mono font-bold">
                      Geral
                    </span>
                  </h4>
                  <span className="text-[11px] text-emerald-200">Consolidação global de todas as operações</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-emerald-200 block">Apontamentos</span>
                <span className="text-xs font-black font-mono text-emerald-300">
                  {activePeriodEntries.length} reg.
                </span>
              </div>
            </div>

            <div className="pt-3.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs uppercase font-bold text-emerald-100">Volume (Sacas):</span>
                <span className="text-2xl font-black font-mono text-white">
                  {totalConsolidadoPeriodSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-emerald-200">sc</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-[#0b634b]">
                <span className="text-xs uppercase font-bold text-emerald-100">Peso Total:</span>
                <span className="text-sm font-black font-mono text-emerald-300">
                  {totalConsolidadoPeriodKg.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-emerald-200">kg (1 sc = 60 kg)</span>
                </span>
              </div>
            </div>
          </div>

          {/* Card Movimentação Capricórnio (Operação Própria - 100% Sólido e Opaco) */}
          <div 
            onClick={() => {
              setDashboardOperacaoFilter('PROPRIA');
              openVolumeBreakdownModal('mes', 'PROPRIA', 'Empresa Capricórnio - Produção Própria');
            }}
            className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer text-white ${
              dashboardOperacaoFilter === 'PROPRIA'
                ? 'bg-[#0c4a6e] border-sky-400 ring-2 ring-sky-500/50 shadow-lg'
                : 'bg-[#082f49] border-sky-600/70 hover:border-sky-400 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#0369a1]">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#051e2f] text-sky-400 border border-sky-500">
                  <Building2 size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                    Capricórnio
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#051e2f] text-sky-300 border border-sky-600 font-mono font-bold">
                      Própria
                    </span>
                  </h4>
                  <span className="text-[11px] text-sky-200">Operações de titularidade própria</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-sky-200 block">Participação</span>
                <span className="text-xs font-black font-mono text-sky-300">
                  {capPeriodShare}%
                </span>
              </div>
            </div>

            <div className="pt-3.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs uppercase font-bold text-sky-100">Volume (Sacas):</span>
                <span className="text-2xl font-black font-mono text-white">
                  {capPeriodSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-sky-200">sc</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-[#0369a1]">
                <span className="text-xs uppercase font-bold text-sky-100">Peso Total:</span>
                <span className="text-sm font-black font-mono text-sky-300">
                  {capPeriodKg.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-sky-200">kg</span>
                </span>
              </div>
            </div>
          </div>

          {/* Card Movimentação Terceiros (Prestação de Serviços - 100% Sólido e Opaco) */}
          <div 
            onClick={() => {
              setDashboardOperacaoFilter('TERCEIRO');
              openVolumeBreakdownModal('mes', 'TERCEIRO', 'Terceiros e Parceiros - Por Clientes');
            }}
            className={`p-4 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer text-white ${
              dashboardOperacaoFilter === 'TERCEIRO'
                ? 'bg-[#4c1d95] border-purple-400 ring-2 ring-purple-500/50 shadow-lg'
                : 'bg-[#3b0764] border-purple-600/70 hover:border-purple-400 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#6b21a8]">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-[#24053d] text-purple-400 border border-purple-500">
                  <Users size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                    Terceiros
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#24053d] text-purple-300 border border-purple-600 font-mono font-bold">
                      Prestação
                    </span>
                  </h4>
                  <span className="text-[11px] text-purple-200">Prestação de serviços operacionais</span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-purple-200 block">Participação</span>
                <span className="text-xs font-black font-mono text-purple-300">
                  {tercPeriodShare}%
                </span>
              </div>
            </div>

            <div className="pt-3.5 space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs uppercase font-bold text-purple-100">Volume (Sacas):</span>
                <span className="text-2xl font-black font-mono text-white">
                  {tercPeriodSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-purple-200">sc</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-[#6b21a8]">
                <span className="text-xs uppercase font-bold text-purple-100">Peso Total:</span>
                <span className="text-sm font-black font-mono text-purple-300">
                  {tercPeriodKg.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-purple-200">kg</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Banner de Auditoria de Consistência Matemática */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-900/80 border border-emerald-500/30 text-xs font-mono">
          <div className="flex items-center gap-2 text-slate-300">
            <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
            <span>
              <strong>Consistência de Dados:</strong> Capricórnio ({capPeriodSacas.toLocaleString('pt-BR')} sc / {capPeriodKg.toLocaleString('pt-BR')} kg) + Terceiros ({tercPeriodSacas.toLocaleString('pt-BR')} sc / {tercPeriodKg.toLocaleString('pt-BR')} kg) = Total Consolidado ({totalConsolidadoPeriodSacas.toLocaleString('pt-BR')} sc / {totalConsolidadoPeriodKg.toLocaleString('pt-BR')} kg)
            </span>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700">
            100% auditado
          </span>
        </div>

        {/* Alerta Visual de Lançamentos Sem Identificação Clara */}
        {semIdentificacaoActiveEntries.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/50 flex items-start gap-3 text-amber-200 text-xs">
            <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold uppercase tracking-wider block">
                Atenção: {semIdentificacaoActiveEntries.length} lançamento(s) sem titularidade definida claramente
              </span>
              <p className="text-[11px] text-amber-300/90 mt-0.5">
                Os apontamentos correspondentes não possuem marcação clara de operação própria nem cliente parceiro identificado. Por favor, verifique esses lançamentos para conferência manual, sem suposições.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 4. SEÇÃO MOVIMENTAÇÃO CAPRICÓRNIO (OPERAÇÃO PRÓPRIA) */}
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900/90 border-2 border-sky-500/50 shadow-xl space-y-5">
        {/* Banner do Módulo Capricórnio / Consolidado */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-sky-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/40">
              {dashboardOperacaoFilter === 'ALL' ? <Layers size={22} /> : <Building2 size={22} />}
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wider text-white flex items-center gap-2">
                {dashboardOperacaoFilter === 'ALL' ? 'Atividades Operacionais (Geral Consolidado)' : 'Movimentação Capricórnio Coffees'}
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-950 text-sky-300 border border-sky-700">
                  {dashboardOperacaoFilter === 'ALL' ? 'Total Consolidado' : 'Operação Própria'}
                </span>
              </h3>
              <p className="text-xs text-sky-200/70">
                {dashboardOperacaoFilter === 'ALL'
                  ? 'Consolidação de todos os turnos e atividades operacionais no período'
                  : 'Atividades operacionais e lotes de titularidade própria da empresa'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-right">
            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-sky-500/40 font-mono">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                {dashboardOperacaoFilter === 'ALL' ? 'Volume Consolidado' : 'Total Próprio'}
              </span>
              <span className="text-sm font-black text-sky-300">
                {dashboardOperacaoFilter === 'ALL'
                  ? `${totalConsolidadoPeriodSacas.toLocaleString('pt-BR')} sc • ${totalConsolidadoPeriodKg.toLocaleString('pt-BR')} kg`
                  : `${capPeriodSacas.toLocaleString('pt-BR')} sc • ${capPeriodKg.toLocaleString('pt-BR')} kg`}
              </span>
            </div>
          </div>
        </div>

        {/* 8 Cards de Atividades */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {(dashboardOperacaoFilter === 'ALL' ? sectorCards : sectorCardsCap).map((card, idx) => {
            const isRepasseCard = card.title.toUpperCase().includes('REPASSE');
            const isRecebimentoCard = card.title.toUpperCase().includes('RECEBIMENTO');
            const theme = getSectorThemeStyles(card.themeColor, card.title);
            return (
              <div 
                key={idx} 
                className={`rounded-2xl overflow-hidden flex flex-col justify-between border bg-slate-900/90 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${theme.border}`}
              >
                <div className={`p-3 border-b border-slate-800 bg-gradient-to-r ${theme.headerBg} flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`p-1.5 rounded-lg border ${theme.accentBadge} shrink-0`}>
                      {getSectorIcon(card.title)}
                    </div>
                    <h4 className="font-black text-xs sm:text-[13px] tracking-wide uppercase text-white truncate" title={card.title}>
                      {card.title}
                    </h4>
                  </div>
                  <div className="shrink-0">
                    {card.producaoTotal > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-bold font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        {card.apontamentosCount && card.apontamentosCount > 1 ? `${card.apontamentosCount} reg.` : 'Ativo'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9.5px] font-medium font-mono px-2 py-0.5 rounded-full bg-slate-950/60 text-slate-400 border border-slate-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                        Ocioso
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">
                        {isRepasseCard ? 'Repasse' : isRecebimentoCard ? 'Recebimento' : 'Produção'}
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className={`text-2xl font-black font-mono tracking-tight ${card.producaoTotal > 0 ? theme.primaryText : 'text-slate-400'}`}>
                          {card.producaoTotal.toLocaleString('pt-BR')}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">sacas</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                        {(card.producaoTotal * 60).toLocaleString('pt-BR')} kg
                      </span>
                    </div>

                    <div className="text-right border-l border-slate-800 pl-3">
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">Ritmo Médio</span>
                      <div className="flex items-center justify-end gap-1 mt-0.5">
                        <Zap size={13} className={card.qtddSacaHora > 0 ? 'text-amber-400' : 'text-slate-600'} />
                        <span className={`text-base font-black font-mono ${card.qtddSacaHora > 0 ? 'text-white' : 'text-slate-500'}`}>
                          {card.qtddSacaHora > 0 ? card.qtddSacaHora : '0'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">sc/h</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Horas c/ Prod.</span>
                      <span className="text-sm font-black font-mono mt-1 text-emerald-300">{card.horasComProd}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">Horas s/ Prod.</span>
                      <span className="text-sm font-black font-mono mt-1 text-slate-300">{card.horasSemProd}</span>
                    </div>
                  </div>

                  {/* Bloco de Paradas Operacionais Registradas */}
                  {card.tempoParadaMinutos > 0 && (
                    <div className="p-2 rounded-xl bg-amber-950/40 border border-amber-600/40 space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-bold uppercase text-amber-300 flex items-center gap-1">
                          <PauseCircle size={11} className="text-amber-400" />
                          <span>Paradas ({card.tempoParadaStr})</span>
                        </span>
                        {card.paradasNaoPlanejadasMinutos > 0 ? (
                          <span className="text-[8.5px] font-mono font-bold px-1.5 py-0.2 rounded bg-rose-900/80 text-rose-200 border border-rose-700/80">
                            🚨 Não Planejada: {card.paradasNaoPlanejadasStr}
                          </span>
                        ) : (
                          <span className="text-[8.5px] font-mono text-slate-400">
                            Planejada
                          </span>
                        )}
                      </div>

                      {/* Detalhamento por Turno se houver mais de um turno com parada */}
                      {card.paradasPorTurno && card.paradasPorTurno.length > 1 && (
                        <div className="flex flex-wrap gap-1 pt-0.5 text-[8.5px] font-mono text-slate-300">
                          {card.paradasPorTurno.map(st => (
                            <span key={st.shiftName} className="px-1.5 py-0.2 rounded bg-slate-900/90 border border-slate-800">
                              {st.shiftName}: {formatStopDuration(st.totalMinutos)}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Principais Motivos */}
                      {card.motivosParadas && card.motivosParadas.length > 0 && (
                        <p className="text-[9px] text-amber-200/90 font-medium truncate" title={card.motivosParadas.join('; ')}>
                          Motivo: {card.motivosParadas.join(', ')}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-800/90 flex items-center justify-between text-[10px]">
                    <span className="text-slate-400 font-bold uppercase">Status</span>
                    <span className="font-mono text-sky-300 font-bold">{card.statusText}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3. Painel de Paradas Operacionais Integradas por Setor (Item 3) */}
        {sectorStoppagesSummary.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border-2 border-amber-500/60 shadow-lg space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-amber-500/30">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
                  <PauseCircle size={18} />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                    Paradas Operacionais no Período e Turno (Agrupadas por Setor)
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-950 text-amber-200 border border-amber-700">
                      {sectorStoppagesSummary.reduce((acc, s) => acc + s.items.length, 0)} ocorrência(s)
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Tempo total de paradas e justificativas detalhadas por setor operacional
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Tempo Total de Paradas</span>
                <span className="text-sm font-black font-mono text-amber-400">
                  {formatStopDuration(sectorStoppagesSummary.reduce((acc, s) => acc + s.totalMinutos, 0))}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sectorStoppagesSummary.map((sec) => (
                <div
                  key={sec.setor}
                  className="p-3.5 rounded-xl bg-slate-900 border border-amber-600/40 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-black uppercase tracking-wide text-white flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                      {sec.setor}
                    </span>
                    <span className="text-xs font-black font-mono text-amber-300 px-2 py-0.5 rounded bg-amber-950/80 border border-amber-700/80">
                      {formatStopDuration(sec.totalMinutos)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-mono">
                    {sec.unplannedMinutos > 0 && (
                      <span className="px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800 font-bold">
                        Não Planejada: {formatStopDuration(sec.unplannedMinutos)}
                      </span>
                    )}
                    {sec.plannedMinutos > 0 && (
                      <span className="px-2 py-0.5 rounded bg-sky-950/80 text-sky-300 border border-sky-800 font-bold">
                        Planejada: {formatStopDuration(sec.plannedMinutos)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-tight">
                      Motivo(s) e Detalhes da Parada:
                    </span>
                    <div className="space-y-1">
                      {sec.items.map((it, iIdx) => (
                        <div
                          key={it.id || iIdx}
                          className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[10px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between font-mono">
                            <span className="font-bold text-slate-300 truncate max-w-[170px]" title={it.atividade}>
                              {it.atividade}
                            </span>
                            <span className="text-amber-400 font-bold shrink-0">{it.tempo}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-400 text-[9.5px]">
                            <span className="text-slate-300 font-medium">{it.motivo}</span>
                            <span className="font-mono text-slate-500 shrink-0 ml-1">({it.shiftName})</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabela Detalhada das Movimentações Internas da Capricórnio */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <FileText size={16} className="text-sky-400" />
              Lotes e Movimentações Internas (Capricórnio)
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {filteredCapMovements.length} registro(s)
              </span>
            </h4>
            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por lote, guia, setor..."
                value={capSearchQuery}
                onChange={e => setCapSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 font-mono"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-sky-500 bg-[#082f49] text-sky-100 uppercase font-black text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3">Atividade Operacional</th>
                  <th className="py-2.5 px-3">Nº Guia / Lote</th>
                  <th className="py-2.5 px-3 text-right">Volume (sc)</th>
                  <th className="py-2.5 px-3 text-right">Peso (kg)</th>
                  <th className="py-2.5 px-3 text-center">Horas Prod.</th>
                  <th className="py-2.5 px-3 text-center">Equipe</th>
                  <th className="py-2.5 px-3">Detalhes / Apontamentos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {filteredCapMovements.length > 0 ? (
                  filteredCapMovements.map((m, idx) => (
                    <tr key={m.id || idx} className="border-b border-slate-700/80 hover:bg-sky-950/40 transition-colors">
                      <td className="py-2 px-3 text-slate-300">{m.data ? formatDateBR(m.data) : '-'}</td>
                      <td className="py-2 px-3 font-bold text-sky-300">{m.atividade}</td>
                      <td className="py-2 px-3 text-white">{m.guia}</td>
                      <td className="py-2 px-3 text-right font-black text-white">{m.qtddSacas.toLocaleString('pt-BR')}</td>
                      <td className="py-2 px-3 text-right text-sky-400">{(m.qtddSacas * 60).toLocaleString('pt-BR')}</td>
                      <td className="py-2 px-3 text-center text-slate-300">{m.horasProd}</td>
                      <td className="py-2 px-3 text-center text-slate-300">{m.numColab || '-'}</td>
                      <td className="py-2 px-3 text-slate-400 text-[11px] truncate max-w-xs" title={m.detalhes}>{m.detalhes}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500 italic">
                      Nenhuma movimentação da Capricórnio encontrada para os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredCapMovements.length > 0 && (
                <tfoot className="border-t-2 border-sky-500/50 bg-slate-900/90 font-mono font-bold">
                  <tr>
                    <td colSpan={3} className="py-2.5 px-3 uppercase text-sky-300">Total Capricórnio:</td>
                    <td className="py-2.5 px-3 text-right text-white font-black text-sm">
                      {filteredCapMovements.reduce((acc, c) => acc + c.qtddSacas, 0).toLocaleString('pt-BR')} sc
                    </td>
                    <td className="py-2.5 px-3 text-right text-sky-400 font-black text-sm">
                      {(filteredCapMovements.reduce((acc, c) => acc + c.qtddSacas, 0) * 60).toLocaleString('pt-BR')} kg
                    </td>
                    <td colSpan={3} className="py-2.5 px-3 text-slate-400 text-right">
                      {filteredCapMovements.length} apontamento(s)
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* 5. SEÇÃO MOVIMENTAÇÃO DE TERCEIROS (PRESTAÇÃO DE SERVIÇOS) */}
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900/90 border-2 border-purple-500/50 shadow-xl space-y-5">
        {/* Banner do Módulo Terceiros */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-purple-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/40">
              <Users size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wider text-white flex items-center gap-2">
                Movimentação de Terceiros
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-700">
                  Prestação de Serviços
                </span>
              </h3>
              <p className="text-xs text-purple-200/70">
                Atividades operacionais prestadas a clientes parceiros externos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-right">
            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-purple-500/40 font-mono">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Terceiros</span>
              <span className="text-sm font-black text-purple-300">
                {tercPeriodSacas.toLocaleString('pt-BR')} sc • {tercPeriodKg.toLocaleString('pt-BR')} kg
              </span>
            </div>
          </div>
        </div>

        {/* Cards Discriminados por Cliente Parceiro */}
        {tercClientSummaryCards.length > 0 ? (
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Volume por Cliente Parceiro no Período:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {tercClientSummaryCards.map((c, idx) => (
                <div 
                  key={idx}
                  onClick={() => setTercSelectedClient(tercSelectedClient === c.cliente ? 'TODOS' : c.cliente)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    tercSelectedClient === c.cliente
                      ? 'bg-purple-950/60 border-purple-400 ring-2 ring-purple-500/30 shadow-md'
                      : 'bg-slate-950/70 border-slate-800 hover:border-purple-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                    <span className="font-bold text-xs text-white truncate max-w-[150px]" title={c.cliente}>
                      {c.cliente}
                    </span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-700">
                      {c.share}%
                    </span>
                  </div>
                  <div className="pt-2 flex items-baseline justify-between font-mono">
                    <span className="text-base font-black text-white">{c.sacas.toLocaleString('pt-BR')} sc</span>
                    <span className="text-xs text-purple-300">{c.kg.toLocaleString('pt-BR')} kg</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono pt-1">
                    {c.apontamentos} apontamento(s)
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-slate-400 text-xs italic">
            Nenhuma prestação de serviço para terceiros registrada no período selecionado.
          </div>
        )}

        {/* Tabela Detalhada das Movimentações de Terceiros */}
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <FileText size={16} className="text-purple-400" />
              Lançamentos e Prestação de Serviços (Terceiros)
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                {filteredTercMovements.length} registro(s)
              </span>
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              {tercClientsList.length > 0 && (
                <select
                  value={tercSelectedClient}
                  onChange={e => setTercSelectedClient(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 text-xs text-purple-300 font-mono focus:outline-none focus:border-purple-500"
                >
                  <option value="TODOS">Todos os Clientes</option>
                  {tercClientsList.map(cli => (
                    <option key={cli} value={cli}>{cli}</option>
                  ))}
                </select>
              )}
              <div className="relative w-full sm:w-56">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar parceiro, lote..."
                  value={tercSearchQuery}
                  onChange={e => setTercSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-purple-500 bg-[#2e1065] text-purple-100 uppercase font-black text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">Cliente Parceiro</th>
                  <th className="py-2.5 px-3">Data</th>
                  <th className="py-2.5 px-3">Atividade Operacional</th>
                  <th className="py-2.5 px-3">Nº Guia / Lote</th>
                  <th className="py-2.5 px-3 text-right">Volume (sc)</th>
                  <th className="py-2.5 px-3 text-right">Peso (kg)</th>
                  <th className="py-2.5 px-3">Detalhes / Apontamentos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono">
                {filteredTercMovements.length > 0 ? (
                  filteredTercMovements.map((m, idx) => (
                    <tr key={m.id || idx} className="border-b border-slate-700/80 hover:bg-purple-950/40 transition-colors">
                      <td className="py-2 px-3 font-bold text-purple-300">{m.clienteTerceiro || 'Terceiro Não Identificado'}</td>
                      <td className="py-2 px-3 text-slate-300">{m.data ? formatDateBR(m.data) : '-'}</td>
                      <td className="py-2 px-3 text-white">{m.atividade}</td>
                      <td className="py-2 px-3 text-slate-300">{m.guia}</td>
                      <td className="py-2 px-3 text-right font-black text-white">{m.qtddSacas.toLocaleString('pt-BR')}</td>
                      <td className="py-2 px-3 text-right text-purple-400">{(m.qtddSacas * 60).toLocaleString('pt-BR')}</td>
                      <td className="py-2 px-3 text-slate-400 text-[11px] truncate max-w-xs" title={m.detalhes}>{m.detalhes}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                      Nenhuma movimentação de terceiros encontrada para os filtros selecionados.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredTercMovements.length > 0 && (
                <tfoot className="border-t-2 border-purple-500/50 bg-slate-900/90 font-mono font-bold">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 uppercase text-purple-300">Total Terceiros:</td>
                    <td className="py-2.5 px-3 text-right text-white font-black text-sm">
                      {filteredTercMovements.reduce((acc, c) => acc + c.qtddSacas, 0).toLocaleString('pt-BR')} sc
                    </td>
                    <td className="py-2.5 px-3 text-right text-purple-400 font-black text-sm">
                      {(filteredTercMovements.reduce((acc, c) => acc + c.qtddSacas, 0) * 60).toLocaleString('pt-BR')} kg
                    </td>
                    <td colSpan={3} className="py-2.5 px-3 text-slate-400 text-right">
                      {filteredTercMovements.length} apontamento(s)
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* 6. INDICADORES E GRÁFICOS CORRESPONDENTES */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <BarChart3 size={20} className="text-emerald-400" />
            <h3 className="text-base font-black uppercase tracking-wider text-white">
              Indicadores e Gráficos Operacionais
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {dateMode === 'dia' ? `Referência: ${formatDateBR(selectedDate)}` : `Período: ${formatDateBR(sortedDates.sStart)} até ${formatDateBR(sortedDates.sEnd)}`}
          </span>
        </div>

      {/* Card do Gráfico Comparativo: Capricornio vs Terceiros */}
      <Card className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700/80">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <BarChart3 size={18} />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black uppercase tracking-wide text-slate-800 dark:text-slate-200">
                Comparativo Operacional: Capricornio vs Terceiros (Sacas)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {graficoComparativoEscopo === 'dia' && `Comparativo do dia selecionado (${selectedDate ? selectedDate.split('-').reverse().join('/') : 'Hoje'})`}
                {graficoComparativoEscopo === 'mes' && `Comparativo acumulado no mês vigente (${currentMonth ? currentMonth.split('-').reverse().join('/') : 'Mês Atual'})`}
                {graficoComparativoEscopo === 'ano' && `Comparativo anual detalhado mês a mês (${currentYear}) - Janeiro a Dezembro`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Seletor de Período do Gráfico: Dia | Mês | Ano (12 Meses) */}
            <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-700/80 border border-slate-200 dark:border-slate-600">
              <button
                type="button"
                onClick={() => setGraficoComparativoEscopo('dia')}
                className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                  graficoComparativoEscopo === 'dia'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Comparar volumes do dia selecionado"
              >
                Dia
              </button>
              <button
                type="button"
                onClick={() => setGraficoComparativoEscopo('mes')}
                className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                  graficoComparativoEscopo === 'mes'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Comparar volumes do mês vigente"
              >
                Mês
              </button>
              <button
                type="button"
                onClick={() => setGraficoComparativoEscopo('ano')}
                className={`px-3 py-1.5 rounded-md font-bold text-xs transition-all cursor-pointer ${
                  graficoComparativoEscopo === 'ano'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-black'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Comparativo Anual mostrando os meses de Jan a Dez"
              >
                Ano
              </button>
            </div>
          </div>
        </div>

        {/* 2 Painéis de Destaque: CAPRICORNIO e TERCEIROS (Layout compacto em Dia e Mês; Completo em Ano) */}
        {graficoComparativoEscopo === 'ano' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-3.5 pt-1">
            {/* Painel CAPRICORNIO */}
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-sky-500/40 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-sky-500/30 mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-md bg-sky-500 inline-block shadow-sm" />
                  <span className="text-xs font-black uppercase tracking-wider text-sky-400">
                    CAPRICORNIO (Operação Própria)
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700">
                  {volumeSegregado.capricornio.shareAno}% do ano
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do dia</span>
                  <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5">
                    {volumeSegregado.capricornio.dia.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas</span>
                </div>
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do mês</span>
                  <span className="text-base sm:text-lg font-black font-mono text-sky-300 block mt-0.5">
                    {volumeSegregado.capricornio.mes.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas</span>
                </div>
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Acumulado ano</span>
                  <span className="text-base sm:text-lg font-black font-mono text-sky-400 block mt-0.5">
                    {volumeSegregado.capricornio.ano.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas ({currentYear})</span>
                </div>
              </div>
            </div>

            {/* Painel TERCEIROS */}
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/40 shadow-sm">
              <div className="flex items-center justify-between pb-2 border-b border-purple-500/30 mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-md bg-purple-500 inline-block shadow-sm" />
                  <span className="text-xs font-black uppercase tracking-wider text-purple-400">
                    TERCEIROS (Prestação de Serviços)
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-700">
                  {volumeSegregado.terceiros.shareAno}% do ano
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do dia</span>
                  <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5">
                    {volumeSegregado.terceiros.dia.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas</span>
                </div>
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do mês</span>
                  <span className="text-base sm:text-lg font-black font-mono text-purple-300 block mt-0.5">
                    {volumeSegregado.terceiros.mes.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas</span>
                </div>
                <div className="bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Acumulado ano</span>
                  <span className="text-base sm:text-lg font-black font-mono text-purple-400 block mt-0.5">
                    {volumeSegregado.terceiros.ano.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">sacas ({currentYear})</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 pt-0.5">
            {/* Bloco Compacto Capricórnio */}
            <div className="p-3 rounded-xl bg-slate-900 border border-sky-500/50 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-sky-500 inline-block shadow-sm" />
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-sky-400 block">
                    Capricórnio (Operação Própria)
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {graficoComparativoEscopo === 'dia' ? 'Volume do Dia Selecionado' : 'Acumulado no Mês Vigente'}
                  </span>
                </div>
              </div>
              <div className="flex items-baseline gap-2 font-mono">
                <span className="text-xl font-black text-white">
                  {(graficoComparativoEscopo === 'dia' ? volumeSegregado.capricornio.dia : volumeSegregado.capricornio.mes).toLocaleString('pt-BR')} <span className="text-xs font-normal text-sky-300">sc</span>
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700">
                  {graficoComparativoEscopo === 'dia' ? `${volumeSegregado.capricornio.shareDia}%` : `${volumeSegregado.capricornio.shareMes}%`}
                </span>
              </div>
            </div>

            {/* Bloco Compacto Terceiros */}
            <div className="p-3 rounded-xl bg-slate-900 border border-purple-500/50 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-md bg-purple-500 inline-block shadow-sm" />
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-purple-400 block">
                    Terceiros (Prestação de Serviços)
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {graficoComparativoEscopo === 'dia' ? 'Volume do Dia Selecionado' : 'Acumulado no Mês Vigente'}
                  </span>
                </div>
              </div>
              <div className="flex items-baseline gap-2 font-mono">
                <span className="text-xl font-black text-white">
                  {(graficoComparativoEscopo === 'dia' ? volumeSegregado.terceiros.dia : volumeSegregado.terceiros.mes).toLocaleString('pt-BR')} <span className="text-xs font-normal text-purple-300">sc</span>
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-700">
                  {graficoComparativoEscopo === 'dia' ? `${volumeSegregado.terceiros.shareDia}%` : `${volumeSegregado.terceiros.shareMes}%`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Gráfico de Barras com Largura Lateral Expandida em Dia/Mês e Sem Contorno Branco no Hover */}
        <div className="h-[260px] w-full mt-3 [&_.recharts-active-bar]:outline-none [&_.recharts-bar-rectangle:focus]:outline-none [&_rect]:outline-none [&_path]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparativoPeriodoData}
              margin={{ top: 20, right: 25, left: 10, bottom: 5 }}
              barCategoryGap={graficoComparativoEscopo === 'ano' ? '15%' : '18%'}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} stroke="#94a3b8" />
              <XAxis 
                dataKey="periodo" 
                tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} 
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                tickFormatter={(v) => Number(v).toLocaleString('pt-BR')}
                width={60}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                formatter={(val: any, name: any) => [`${Number(val).toLocaleString('pt-BR')} sacas`, name]}
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  color: '#fff', 
                  borderRadius: '8px', 
                  border: 'none', 
                  fontWeight: 'bold', 
                  fontSize: '11px' 
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: 8, fontSize: 11, fontWeight: 700 }} 
              />
              <Bar 
                dataKey="Capricornio" 
                fill="#0284c7" 
                radius={[4, 4, 0, 0]} 
                maxBarSize={graficoComparativoEscopo === 'ano' ? 32 : 110}
                isAnimationActive={false}
                activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
              >
                <LabelList 
                  dataKey="Capricornio" 
                  position="top" 
                  formatter={(v: any) => v > 0 ? (graficoComparativoEscopo === 'ano' ? (v >= 1000 ? `${Math.round(v/1000)}k` : String(v)) : Number(v).toLocaleString('pt-BR')) : ''}
                  style={{ fontSize: 10, fontWeight: 800, fill: '#0284c7' }}
                />
              </Bar>
              <Bar 
                dataKey="Terceiros" 
                fill="#8b5cf6" 
                radius={[4, 4, 0, 0]} 
                maxBarSize={graficoComparativoEscopo === 'ano' ? 32 : 110}
                isAnimationActive={false}
                activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
              >
                <LabelList 
                  dataKey="Terceiros" 
                  position="top" 
                  formatter={(v: any) => v > 0 ? (graficoComparativoEscopo === 'ano' ? (v >= 1000 ? `${Math.round(v/1000)}k` : String(v)) : Number(v).toLocaleString('pt-BR')) : ''}
                  style={{ fontSize: 10, fontWeight: 800, fill: '#8b5cf6' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Two Horizontal Charts: Volume de Movimentação e Pódio da Semana (Optimized height h-[255px]) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* Chart 1: Volume de Movimentação */}
        <Card className={`p-3.5 rounded-xl flex flex-col justify-between ${
          highContrast 
            ? 'bg-white dark:bg-slate-950 border-2 border-slate-900 dark:border-white shadow-md' 
            : 'bg-white dark:bg-slate-800 shadow-xs border border-slate-200 dark:border-slate-700'
        }`}>
          <div className={`flex items-center justify-between pb-2 mb-1 ${
            highContrast ? 'border-b-2 border-slate-900 dark:border-white' : 'border-b border-slate-100 dark:border-slate-700'
          }`}>
            <h4 className={`text-xs font-black uppercase tracking-wide flex items-center gap-1.5 ${
              highContrast ? 'text-black dark:text-white font-black' : 'text-slate-800 dark:text-slate-200'
            }`}>
              <BarChart3 size={15} className={highContrast ? 'text-blue-700 dark:text-blue-400' : 'text-blue-600'} />
              Volume de Movimentação ({dateMode === 'dia' ? 'Dia' : 'Período'})
            </h4>
            <span className={`text-[11px] font-bold font-mono ${
              highContrast ? 'text-black dark:text-white font-black' : 'text-slate-500'
            }`}>
              Total: {volumeDiaTotal.toLocaleString('pt-BR')} sc
            </span>
          </div>

          <div className="h-[255px] w-full [&_.recharts-active-bar]:outline-none [&_.recharts-bar-rectangle:focus]:outline-none [&_rect]:outline-none [&_path]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={dailyChartData}
                margin={{ top: 2, right: 35, left: 5, bottom: 0 }}
                barCategoryGap="14%"
              >
                <CartesianGrid 
                  strokeDasharray={highContrast ? '2 2' : '3 3'} 
                  horizontal={false} 
                  opacity={highContrast ? 0.6 : 0.25} 
                  stroke={highContrast ? '#475569' : '#94a3b8'} 
                />
                <XAxis 
                  type="number" 
                  domain={[0, (dataMax: number) => Math.max(100, Math.ceil((dataMax * 1.15) / 50) * 50)]}
                  tick={{ fontSize: 9.5, fill: highContrast ? '#0f172a' : '#94a3b8', fontWeight: 700 }} 
                  tickFormatter={(v) => Number(v).toLocaleString('pt-BR')}
                />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  interval={0}
                  tick={<LeftAlignedYAxisTick />} 
                  width={175} 
                  axisLine={{ stroke: highContrast ? '#0f172a' : '#475569', strokeWidth: highContrast ? 2 : 1 }}
                  tickLine={false}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                  formatter={(val: any) => [`${Number(val).toLocaleString('pt-BR')} sacas`, 'Volume']}
                  contentStyle={{ 
                    backgroundColor: highContrast ? '#000000' : '#1e293b', 
                    color: '#fff', 
                    borderRadius: '8px', 
                    border: highContrast ? '2px solid #ffffff' : 'none', 
                    fontWeight: 'bold', 
                    fontSize: '11px' 
                  }}
                />
                <Bar 
                  dataKey="volume" 
                  fill="#0284c7" 
                  radius={[0, 4, 4, 0]} 
                  barSize={12}
                  isAnimationActive={false}
                  activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
                  stroke={highContrast ? '#0f172a' : undefined}
                  strokeWidth={highContrast ? 1.5 : 0}
                >
                  <LabelList 
                    dataKey="volume" 
                    position="right" 
                    formatter={(v: any) => v > 0 ? Number(v).toLocaleString('pt-BR') : ''} 
                    style={{ 
                      fill: highContrast ? '#0f172a' : '#94a3b8', 
                      fontSize: 9.5, 
                      fontWeight: highContrast ? 900 : 700 
                    }} 
                  />
                  {dailyChartData.map((entry, index) => {
                    const isRep = entry.name.includes('REPASSE');
                    let cellFill = '#64748b';
                    if (isRep) {
                      cellFill = entry.volume > 0 ? (highContrast ? '#dc2626' : '#ef4444') : '#64748b';
                    } else {
                      cellFill = entry.volume > 0 ? (highContrast ? '#0284c7' : '#0284c7') : '#64748b';
                    }
                    return <Cell key={`cell-${index}`} fill={cellFill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Chart 2: Pódio da Semana (Volume por Setor com Eixo Positivo e Negativo para Repasse) */}
        <Card className={`p-3.5 rounded-xl flex flex-col justify-between ${
          highContrast 
            ? 'bg-white dark:bg-slate-950 border-2 border-slate-900 dark:border-white shadow-md' 
            : 'bg-white dark:bg-slate-800 shadow-xs border border-slate-200 dark:border-slate-700'
        }`}>
          <div className={`flex items-center justify-between pb-2 mb-1 ${
            highContrast ? 'border-b-2 border-slate-900 dark:border-white' : 'border-b border-slate-100 dark:border-slate-700'
          }`}>
            <h4 className={`text-xs font-black uppercase tracking-wide flex items-center gap-1.5 ${
              highContrast ? 'text-black dark:text-white font-black' : 'text-slate-800 dark:text-slate-200'
            }`}>
              <Award size={15} className={highContrast ? 'text-amber-600 dark:text-amber-400' : 'text-amber-500'} />
              Pódio da Semana: Volume por Setor (SC)
            </h4>
            <div className="flex items-center gap-2">
              <span className={`text-[9.5px] font-bold flex items-center gap-1 ${
                highContrast ? 'text-red-700 dark:text-red-400 font-black' : 'text-rose-500'
              }`}>
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-600"></span> Repasse (&lt; 0)
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                highContrast 
                  ? 'bg-black text-amber-300 border border-amber-300 font-black' 
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
              }`}>
                Ranking Semanal
              </span>
            </div>
          </div>

          <div className="h-[255px] w-full [&_.recharts-active-bar]:outline-none [&_.recharts-bar-rectangle:focus]:outline-none [&_rect]:outline-none [&_path]:outline-none">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={podiumWeeklyData}
                margin={{ top: 2, right: 45, left: 10, bottom: 0 }}
                barCategoryGap="14%"
              >
                <CartesianGrid 
                  strokeDasharray={highContrast ? '2 2' : '3 3'} 
                  horizontal={false} 
                  opacity={highContrast ? 0.6 : 0.25} 
                  stroke={highContrast ? '#475569' : '#94a3b8'} 
                />
                <XAxis 
                  type="number" 
                  domain={podiumXDomain}
                  tick={{ fontSize: 9.5, fill: highContrast ? '#0f172a' : '#94a3b8', fontWeight: 700 }} 
                  tickFormatter={(v) => Number(v).toLocaleString('pt-BR')}
                />
                <YAxis 
                  dataKey="name" 
                  type="category" 
                  interval={0}
                  tick={<LeftAlignedYAxisTick />} 
                  width={175} 
                  axisLine={{ stroke: highContrast ? '#0f172a' : '#475569', strokeWidth: highContrast ? 2 : 1 }}
                  tickLine={false}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                  formatter={(val: any, _name: any, item: any) => {
                    const num = Number(val);
                    const isRep = item?.payload?.isRepasse || num < 0;
                    if (isRep && num !== 0) {
                      return [`-${Math.abs(num).toLocaleString('pt-BR')} sacas (Retrabalho)`, 'Volume Semanal'];
                    }
                    return [`${num.toLocaleString('pt-BR')} sacas`, 'Volume Semanal'];
                  }}
                  contentStyle={{ 
                    backgroundColor: highContrast ? '#000000' : '#1e293b', 
                    color: '#fff', 
                    borderRadius: '8px', 
                    border: highContrast ? '2px solid #ffffff' : 'none', 
                    fontWeight: 'bold', 
                    fontSize: '11px' 
                  }}
                />
                <ReferenceLine 
                  x={0} 
                  stroke={highContrast ? '#000000' : '#64748b'} 
                  strokeWidth={highContrast ? 2 : 1.5} 
                />
                <Bar 
                  dataKey="volume" 
                  fill="#0d9488" 
                  radius={[0, 4, 4, 0]} 
                  barSize={12}
                  isAnimationActive={false}
                  activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
                  stroke={highContrast ? '#0f172a' : undefined}
                  strokeWidth={highContrast ? 1.5 : 0}
                >
                  <LabelList 
                    dataKey="volume" 
                    content={(props: any) => {
                      const { x, y, width, height, value } = props;
                      if (value === 0 || value === undefined || value === null) return null;
                      const isNegative = value < 0;
                      const displayVal = isNegative
                        ? `-${Math.abs(value).toLocaleString('pt-BR')}`
                        : Number(value).toLocaleString('pt-BR');

                      const textX = isNegative
                        ? Math.min(x, x + width) - 5
                        : Math.max(x, x + width) + 5;
                      const anchor = isNegative ? 'end' : 'start';
                      
                      let fill = '#94a3b8';
                      if (isNegative) {
                        fill = highContrast ? '#dc2626' : '#f87171';
                      } else {
                        fill = highContrast ? '#0f172a' : '#94a3b8';
                      }

                      return (
                        <text
                          x={textX}
                          y={y + height / 2 + 3.5}
                          fill={fill}
                          fontSize={highContrast ? 10 : 9.5}
                          fontWeight={highContrast ? 900 : 700}
                          textAnchor={anchor}
                        >
                          {displayVal}
                        </text>
                      );
                    }}
                  />
                  {podiumWeeklyData.map((entry, index) => {
                    const isRepasse = entry.isRepasse;
                    let fill = '#64748b';
                    if (isRepasse) {
                      fill = entry.volume < 0 ? (highContrast ? '#dc2626' : '#ef4444') : '#64748b';
                    } else if (entry.volume > 0) {
                      if (highContrast) {
                        if (index === 0) fill = '#059669'; // High contrast green
                        else if (index === 1) fill = '#0891b2'; // High contrast cyan
                        else if (index === 2) fill = '#7c3aed'; // High contrast purple
                        else fill = '#2563eb'; // High contrast blue
                      } else {
                        if (index === 0) fill = '#10b981';
                        else if (index === 1) fill = '#06b6d4';
                        else if (index === 2) fill = '#8b5cf6';
                        else fill = '#0284c7';
                      }
                    }
                    return <Cell key={`pod-${index}`} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Chart 3: Rebenefício: Produção vs Repasse vs Meta Diária (Optimized height h-[255px]) */}
      <Card className={`p-3.5 sm:p-4 rounded-xl ${
        highContrast 
          ? 'bg-white dark:bg-slate-950 border-2 border-slate-900 dark:border-white shadow-md' 
          : 'bg-white dark:bg-slate-800 shadow-xs border border-slate-200 dark:border-slate-700'
      }`}>
        <div className={`flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2.5 mb-1.5 ${
          highContrast ? 'border-b-2 border-slate-900 dark:border-white' : 'border-b border-slate-100 dark:border-slate-700'
        }`}>
          <div>
            <h4 className={`text-xs sm:text-sm font-black uppercase tracking-wide ${
              highContrast ? 'text-black dark:text-white font-black' : 'text-slate-800 dark:text-slate-200'
            }`}>
              Rebenefício: Produção vs Repasse vs Meta Diária
            </h4>
          </div>
          
          <div className={`flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] font-black px-2.5 py-1 rounded-xl ${
            highContrast 
              ? 'bg-slate-100 dark:bg-slate-900 border-2 border-slate-800 dark:border-slate-300 text-black dark:text-white' 
              : 'bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700'
          }`}>
            <span className="flex items-center gap-1 text-blue-700 dark:text-blue-400 font-bold">
              <span className="w-2.5 h-2.5 bg-blue-600 rounded-full shrink-0" /> Produção Líquida
            </span>
            <span className="flex items-center gap-1 text-red-600 dark:text-red-400 font-bold">
              <span className="w-2.5 h-2.5 bg-red-600 rounded-full shrink-0" /> Repasse / Retrabalho
            </span>
            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-600 rounded shrink-0" /> Meta ({rebeneficioTarget.metaDiaria} sc)
            </span>
          </div>
        </div>

        <div className="h-[250px] w-full mt-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rebeneficioLineData} margin={{ top: 10, right: 25, left: 5, bottom: 20 }}>
              <CartesianGrid 
                strokeDasharray={highContrast ? '2 2' : '3 3'} 
                opacity={highContrast ? 0.55 : 0.25} 
                stroke={highContrast ? '#475569' : '#94a3b8'} 
              />
              <XAxis 
                dataKey="dia" 
                interval={0}
                tick={{ fontSize: 9, fontWeight: 700, fill: highContrast ? '#0f172a' : '#94a3b8' }}
                angle={-45}
                textAnchor="end"
                height={35}
                tickMargin={2}
                axisLine={{ stroke: highContrast ? '#0f172a' : '#475569', strokeWidth: highContrast ? 2 : 1 }}
                tickLine={{ stroke: highContrast ? '#0f172a' : '#475569' }}
              />
              <YAxis 
                domain={[0, yMaxRebeneficio]} 
                ticks={yTicksRebeneficio}
                tick={{ fontSize: 9.5, fontWeight: 700, fill: highContrast ? '#0f172a' : '#94a3b8' }}
                axisLine={{ stroke: highContrast ? '#0f172a' : '#475569', strokeWidth: highContrast ? 2 : 1 }}
                tickLine={{ stroke: highContrast ? '#0f172a' : '#475569' }}
                width={38}
                tickFormatter={(val) => `${val}`}
              />
              <Tooltip 
                formatter={(val: any, name: any) => {
                  if (name === 'repasse') {
                    return [`${Number(val)} sacas`, 'Repasse / Retrabalho'];
                  }
                  if (name === 'producao') {
                    return [`${val} sacas`, 'Produção Líquida'];
                  }
                  return [`${val} sacas`, 'Meta Diária'];
                }}
                contentStyle={{ 
                  backgroundColor: highContrast ? '#000000' : '#0f172a', 
                  color: '#fff', 
                  borderRadius: '8px', 
                  border: highContrast ? '2px solid #ffffff' : 'none', 
                  fontWeight: 'bold', 
                  fontSize: '11px' 
                }}
              />
              {/* Zero baseline */}
              <ReferenceLine 
                y={0} 
                stroke={highContrast ? '#000000' : '#64748b'} 
                strokeWidth={highContrast ? 2 : 1.5} 
              />
              {/* Target daily line */}
              <ReferenceLine 
                y={rebeneficioTarget.metaDiaria} 
                stroke={highContrast ? '#059669' : '#10b981'} 
                strokeDasharray="4 4" 
                strokeWidth={highContrast ? 2.5 : 2}
                label={{ 
                  value: `Meta: ${rebeneficioTarget.metaDiaria}`, 
                  fill: highContrast ? '#059669' : '#10b981', 
                  fontSize: 10, 
                  fontWeight: 800,
                  position: 'top' 
                }} 
              />
              <Line 
                type="monotone" 
                dataKey="producao" 
                stroke={highContrast ? '#0284c7' : '#0284c7'} 
                strokeWidth={highContrast ? 3.5 : 2.5} 
                dot={{ r: highContrast ? 4.5 : 3, strokeWidth: highContrast ? 2 : 1, fill: '#0284c7' }} 
                activeDot={{ r: 6 }} 
                isAnimationActive={false}
                name="producao" 
              />
              <Line 
                type="monotone" 
                dataKey="repasse" 
                stroke="#ef4444" 
                strokeWidth={2.5} 
                dot={{ r: 3, strokeWidth: 1, fill: '#ef4444' }} 
                activeDot={{ r: 6 }} 
                isAnimationActive={false}
                name="repasse" 
              />
              <Line 
                type="monotone" 
                dataKey="meta" 
                stroke="#10b981" 
                strokeWidth={1.5} 
                strokeDasharray="4 4" 
                dot={false} 
                isAnimationActive={false}
                name="meta" 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>
      </div>

      {/* 7. NOVA SEÇÃO: GRÁFICO ANALÍTICO POR ATIVIDADE E PERÍODO (Final da Página) */}
      <div className="p-4 sm:p-6 rounded-2xl bg-slate-900/90 border-2 border-emerald-500/50 shadow-xl space-y-5 text-white">
        {/* Banner do Painel Analítico */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-emerald-500/30">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
              <TrendingUp size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black uppercase tracking-wider text-white flex items-center gap-2">
                Gráfico Analítico por Atividade e Período
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-700">
                  Painel Customizável
                </span>
              </h3>
              <p className="text-xs text-emerald-200/70">
                Análise gráfica combinada por atividade, turno e período temporal com segregação de titularidade
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-right">
            <div className="bg-slate-950/80 px-3 py-1.5 rounded-xl border border-emerald-500/40 font-mono">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total do Período</span>
              <span className="text-sm font-black text-emerald-300">
                {analiticoData.totalPeriodoSacas.toLocaleString('pt-BR')} sc • {analiticoData.totalPeriodoKg.toLocaleString('pt-BR')} kg
              </span>
            </div>
          </div>
        </div>

        {/* Barra de Filtros Combináveis: Atividade, Turnos, Tipo de Operação e Intervalo de Datas */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/90 p-3 rounded-xl border border-slate-800 shadow-inner">
          <div className="flex flex-wrap items-center gap-3">
            {/* Filtro Atividade */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Atividade:</span>
              <select
                aria-label="Filtro de Atividade do Gráfico Analítico"
                value={analiticoAtividade}
                onChange={e => setAnaliticoAtividade(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-xs font-bold font-mono text-emerald-300 border border-slate-700 hover:border-emerald-500/70 focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="ALL">Todas Consolidado</option>
                {availableActivitiesForAnalitico.map(act => (
                  <option key={act} value={act}>{act}</option>
                ))}
              </select>
            </div>

            {/* Filtro Turno */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Turno:</span>
              <select
                aria-label="Filtro de Turno do Gráfico Analítico"
                value={analiticoTurno}
                onChange={e => setAnaliticoTurno(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-xs font-bold font-mono text-emerald-300 border border-slate-700 hover:border-emerald-500/70 focus:outline-none focus:border-emerald-400 cursor-pointer"
              >
                <option value="ALL">Todos os Turnos</option>
                {availableShiftsForSelect.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Filtro Tipo de Operação (Próprio / Terceiros / Comparar Ambas) */}
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">Operação:</span>
              <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-700 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setAnaliticoTipoOperacao('TODAS')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    analiticoTipoOperacao === 'TODAS'
                      ? 'bg-emerald-600 text-white font-black shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Comparar Ambas as Operações (Capricórnio e Terceiros)"
                >
                  Comparar Ambas
                </button>
                <button
                  type="button"
                  onClick={() => setAnaliticoTipoOperacao('PROPRIA')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    analiticoTipoOperacao === 'PROPRIA'
                      ? 'bg-sky-600 text-white font-black shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Exclusivamente Movimentação Própria (Capricórnio)"
                >
                  Próprio
                </button>
                <button
                  type="button"
                  onClick={() => setAnaliticoTipoOperacao('TERCEIRO')}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    analiticoTipoOperacao === 'TERCEIRO'
                      ? 'bg-purple-600 text-white font-black shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Exclusivamente Movimentação de Terceiros"
                >
                  Terceiros
                </button>
              </div>
            </div>
          </div>

          {/* Filtro de Intervalo de Datas com Atalhos Rápidos */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700 font-mono text-xs">
              <span className="text-[10px] uppercase font-bold text-slate-400">De:</span>
              <input
                type="date"
                value={analiticoStartDate}
                onChange={e => {
                  if (e.target.value) setAnaliticoStartDate(e.target.value);
                }}
                className="bg-transparent text-emerald-300 font-bold outline-none cursor-pointer [color-scheme:dark]"
              />
              <span className="text-[10px] uppercase font-bold text-slate-400 ml-1">Até:</span>
              <input
                type="date"
                value={analiticoEndDate}
                onChange={e => {
                  if (e.target.value) setAnaliticoEndDate(e.target.value);
                }}
                className="bg-transparent text-emerald-300 font-bold outline-none cursor-pointer [color-scheme:dark]"
              />
            </div>

            <div className="hidden sm:flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[10.5px] font-bold">
              <button
                type="button"
                onClick={() => {
                  const today = getSafeLocalDateStr();
                  const d7 = new Date();
                  d7.setDate(d7.getDate() - 6);
                  setAnaliticoStartDate(getSafeLocalDateStr(d7));
                  setAnaliticoEndDate(today);
                }}
                className="px-2 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                7d
              </button>
              <button
                type="button"
                onClick={() => {
                  const today = getSafeLocalDateStr();
                  const d15 = new Date();
                  d15.setDate(d15.getDate() - 14);
                  setAnaliticoStartDate(getSafeLocalDateStr(d15));
                  setAnaliticoEndDate(today);
                }}
                className="px-2 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                15d
              </button>
              <button
                type="button"
                onClick={() => {
                  const today = getSafeLocalDateStr();
                  const d30 = new Date();
                  d30.setDate(d30.getDate() - 29);
                  setAnaliticoStartDate(getSafeLocalDateStr(d30));
                  setAnaliticoEndDate(today);
                }}
                className="px-2 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                30d
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const y = now.getFullYear();
                  const m = now.getMonth();
                  const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
                  const lastDay = new Date(y, m + 1, 0).getDate();
                  const last = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
                  setAnaliticoStartDate(first);
                  setAnaliticoEndDate(last);
                }}
                className="px-2 py-0.5 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Mês
              </button>
            </div>
          </div>
        </div>

        {/* Cards de Métricas do Gráfico Analítico */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Volume Total</span>
            <span className="text-base sm:text-lg font-black font-mono text-emerald-400 block mt-0.5">
              {analiticoData.totalPeriodoSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal">sc</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {analiticoData.totalPeriodoKg.toLocaleString('pt-BR')} kg
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-sky-900/60">
            <span className="text-[10px] uppercase font-bold text-sky-400 block">Capricórnio (Própria)</span>
            <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5">
              {analiticoData.capPeriodoSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-sky-300">sc</span>
            </span>
            <span className="text-[10px] font-mono text-sky-400/80">
              {analiticoData.capShare}% de participação
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-purple-900/60">
            <span className="text-[10px] uppercase font-bold text-purple-400 block">Terceiros (Prestação)</span>
            <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5">
              {analiticoData.tercPeriodoSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-purple-300">sc</span>
            </span>
            <span className="text-[10px] font-mono text-purple-400/80">
              {analiticoData.tercShare}% de participação
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Média Diária</span>
            <span className="text-base sm:text-lg font-black font-mono text-amber-300 block mt-0.5">
              {analiticoData.mediaDiaria.toLocaleString('pt-BR')} <span className="text-xs font-normal">sc/dia</span>
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {analiticoData.chartPoints.length} dia(s) analisado(s)
            </span>
          </div>

          <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Pico Diário</span>
            <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5">
              {analiticoData.picoSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-emerald-300">sc</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              em {analiticoData.picoData}
            </span>
          </div>
        </div>

        {/* Gráfico Analítico (Eixo Y: Sacas | Eixo X: Linha do Tempo de Datas) */}
        <div className="h-[320px] w-full pt-1 [&_.recharts-active-bar]:outline-none [&_.recharts-bar-rectangle:focus]:outline-none [&_rect]:outline-none [&_path]:outline-none">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analiticoData.chartPoints}
              margin={{ top: 20, right: 25, left: 10, bottom: 25 }}
              barCategoryGap="16%"
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} stroke="#94a3b8" />
              <XAxis 
                dataKey="diaFormatado" 
                tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} 
                axisLine={{ stroke: '#475569' }}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }}
                tickFormatter={(v) => Number(v).toLocaleString('pt-BR')}
                width={65}
                axisLine={{ stroke: '#475569' }}
                tickLine={false}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                formatter={(val: any, name: any) => [`${Number(val).toLocaleString('pt-BR')} sacas`, name]}
                labelFormatter={(_label: any, payload: any) => {
                  const d = payload && payload[0]?.payload?.data;
                  return d ? `Data: ${formatDateBR(d)}` : 'Data';
                }}
                contentStyle={{ 
                  backgroundColor: '#0f172a', 
                  color: '#fff', 
                  borderRadius: '8px', 
                  border: 'none', 
                  fontWeight: 'bold', 
                  fontSize: '11px' 
                }}
              />
              <Legend 
                wrapperStyle={{ paddingTop: 10, fontSize: 11, fontWeight: 700 }} 
              />

              {(analiticoTipoOperacao === 'TODAS' || analiticoTipoOperacao === 'PROPRIA') && (
                <Bar 
                  dataKey="capricornio" 
                  name="Capricórnio (Própria)" 
                  fill="#0284c7" 
                  radius={[4, 4, 0, 0]} 
                  maxBarSize={analiticoTipoOperacao === 'TODAS' ? 36 : 48}
                  isAnimationActive={false}
                  activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
                />
              )}

              {(analiticoTipoOperacao === 'TODAS' || analiticoTipoOperacao === 'TERCEIRO') && (
                <Bar 
                  dataKey="terceiros" 
                  name="Terceiros (Prestação)" 
                  fill="#8b5cf6" 
                  radius={[4, 4, 0, 0]} 
                  maxBarSize={analiticoTipoOperacao === 'TODAS' ? 36 : 48}
                  isAnimationActive={false}
                  activeBar={{ fillOpacity: 0.95, stroke: 'none', strokeWidth: 0 }}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>



      {/* Modal Interativo: Adicionar / Definir Meta Operacional */}
      {isAddMetaModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsAddMetaModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <Target size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Definir Metas Operacionais
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Configuração de produtividade e horários com persistência local
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddMetaModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveRebeneficioTarget(metaDraft);
                setRebeneficioTarget(metaDraft);
                setIsAddMetaModalOpen(false);
                try {
                  window.dispatchEvent(new CustomEvent('talos_data_updated', { detail: { module: 'warehouse' } }));
                } catch (_) {}
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Meta Diária (Sacas) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={metaDraft.metaDiaria}
                    onChange={(e) => setMetaDraft(prev => ({ ...prev, metaDiaria: Number(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Meta por Hora (sc/h) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={metaDraft.metaPorHora}
                    onChange={(e) => setMetaDraft(prev => ({ ...prev, metaPorHora: Number(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário Início Turno *
                  </label>
                  <input
                    type="time"
                    required
                    value={metaDraft.horaInicio}
                    onChange={(e) => setMetaDraft(prev => ({ ...prev, horaInicio: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Horário Fim Turno *
                  </label>
                  <input
                    type="time"
                    required
                    value={metaDraft.horaFim}
                    onChange={(e) => setMetaDraft(prev => ({ ...prev, horaFim: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddMetaModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all cursor-pointer"
                >
                  Salvar Meta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pop-up Modal Analítico de Volumes (Dia, Mês e Ano) com Atividades e Terceiros por Cliente */}
      {breakdownModal && (
        <WarehouseVolumeBreakdownModal
          isOpen={breakdownModal.isOpen}
          onClose={() => setBreakdownModal(null)}
          periodo={breakdownModal.periodo}
          operacao={breakdownModal.operacao}
          title={breakdownModal.title}
          selectedDate={selectedDate}
          selectedMonth={selectedMonth}
          selectedYear={selectedYear}
          entries={entries}
        />
      )}

      {/* Modal Interativo de Seleção de Intervalo de Datas com Calendário */}
      <InteractiveRangeCalendarModal
        isOpen={isRangeCalendarOpen}
        onClose={() => setIsRangeCalendarOpen(false)}
        startDate={startDate}
        endDate={endDate}
        onApply={(sStart, sEnd) => {
          setStartDate(sStart);
          setEndDate(sEnd);
          setIsRangeCalendarOpen(false);
        }}
        entries={entries}
      />
    </div>
  );
};

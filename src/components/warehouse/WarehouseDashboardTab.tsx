import React, { useState, useMemo, useRef } from 'react';
import { ProductionEntry } from '../../types';
import { WarehouseVolumeBreakdownModal } from './WarehouseVolumeBreakdownModal';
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
  parseDateSafe
} from '../../services/warehouseData';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData } from '../../services/pdfExportService';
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
  CalendarCheck
} from 'lucide-react';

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

  const handleExportBoletimPDF = () => {
    const data = prepareBoletimDiarioData(entries, selectedDate);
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
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    onDateChange(`${year}-${month}-${day}`);
  };

  const handleNextDay = () => {
    if (!onDateChange) return;
    const d = parseDateSafe(selectedDate);
    d.setDate(d.getDate() + 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    onDateChange(`${year}-${month}-${day}`);
  };

  const handleToday = () => {
    if (!onDateChange) return;
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    onDateChange(`${year}-${month}-${day}`);
  };

  // Anos disponíveis para filtro: estritamente anos que possuem registros de produção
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
    // Se não houver registros cadastrados ainda no sistema, usa o ano corrente como fallback
    if (years.size === 0) {
      years.add(new Date().getFullYear().toString());
    }
    return Array.from(years).sort().reverse();
  }, [entries]);

  // Derivação do Ano e Mês selecionados (sincronizados com selectedDate)
  const selectedYear = useMemo(() => {
    const y = selectedDate ? selectedDate.slice(0, 4) : '';
    if (availableYears.includes(y)) return y;
    return availableYears[0] || new Date().getFullYear().toString();
  }, [selectedDate, availableYears]);

  const selectedMonth = useMemo(() => {
    return selectedDate ? selectedDate.slice(5, 7) : String(new Date().getMonth() + 1).padStart(2, '0');
  }, [selectedDate]);

  // Handlers para seleção de Mês e Ano anteriores ou atuais
  const handleMonthFilterChange = (newMonth: string) => {
    if (!onDateChange) return;
    const parts = (selectedDate || new Date().toISOString().slice(0, 10)).split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(newMonth, 10);
    const maxDays = new Date(y, m, 0).getDate();
    const currentDayNum = parseInt(parts[2] || '1', 10);
    const safeDay = String(Math.min(currentDayNum, maxDays)).padStart(2, '0');
    onDateChange(`${parts[0]}-${newMonth}-${safeDay}`);
  };

  const handleYearFilterChange = (newYear: string) => {
    if (!onDateChange) return;
    const parts = (selectedDate || new Date().toISOString().slice(0, 10)).split('-');
    const y = parseInt(newYear, 10);
    const m = parseInt(parts[1] || '1', 10);
    const maxDays = new Date(y, m, 0).getDate();
    const currentDayNum = parseInt(parts[2] || '1', 10);
    const safeDay = String(Math.min(currentDayNum, maxDays)).padStart(2, '0');
    const safeMonth = parts[1] || '01';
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

    const entriesDia = entries.filter(e => e.data === selectedDate);
    const entriesMes = entries.filter(e => e.data && e.data.startsWith(currentMonth));
    const entriesAno = entries.filter(e => e.data && e.data.startsWith(currentYear));

    // Capricornio (Própria)
    const capDia = Math.round(entriesDia.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capMes = Math.round(entriesMes.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capAno = Math.round(entriesAno.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capApontamentosDia = entriesDia.filter(e => e.tipoOperacao !== 'TERCEIRO').length;

    // Terceiros
    const tercDia = Math.round(entriesDia.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercMes = Math.round(entriesMes.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercAno = Math.round(entriesAno.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercApontamentosDia = entriesDia.filter(e => e.tipoOperacao === 'TERCEIRO').length;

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
  }, [entries, selectedDate, currentMonth, currentYear]);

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
      const cap = Math.round(mEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
      const terc = Math.round(mEntries.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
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
      return entries.filter(e => e.tipoOperacao !== 'TERCEIRO');
    }
    if (dashboardOperacaoFilter === 'TERCEIRO') {
      return entries.filter(e => e.tipoOperacao === 'TERCEIRO');
    }
    return entries;
  }, [entries, dashboardOperacaoFilter]);

  // Filter entries for the selected day based on effective scope
  const dayEntries = useMemo(() => {
    return effectiveEntries.filter(e => e.data === selectedDate);
  }, [effectiveEntries, selectedDate]);

  // Aggregator helper for a specific activity or group of activities
  const getAggregatedData = (
    activityNames: string[],
    targetKey: string,
    title: string,
    category: string,
    themeColor: string
  ): SectorCardData => {
    const isRecebimento = title === 'RECEBIMENTO';
    const isRepasse = title.includes('REPASSE');
    const isRebeneficioProd = title === 'REBENEFÍCIO (PRODUÇÃO)';
    const isStickersVdp = title.includes('STICKERS') || title.includes('VDP') || title.includes('TICKER');
    const isColetaVacuo = title.includes('COLETA') || title.includes('VÁCUO');
    const isRebeneficio = isRebeneficioProd || isRepasse || category === 'REBENEFÍCIO';

    const matched = dayEntries.filter(e => {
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
    getAggregatedData(['RECEBIMENTO'], 'RECEBIMENTO', 'Recebimento', 'RECEBIMENTO', 'emerald'),
    getAggregatedData(['REBENEFÍCIO (PRODUÇÃO)'], 'REBENEFÍCIO (PRODUÇÃO)', 'Rebenefício (PRODUÇÃO)', 'REBENEFÍCIO', 'amber'),
    getAggregatedData(['REBENEFÍCIO (REPASSE)'], 'REBENEFÍCIO (REPASSE)', 'Rebenefício (REPASSE)', 'REBENEFÍCIO', 'rose'),
    getAggregatedData(['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'], 'EMBALAGEM (STICKERS / VDP)', 'Embalagem (STICKERS/VDP)', 'EMBALAGEM', 'purple'),
    getAggregatedData(['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'], 'EXPEDIÇÃO (PILHA SIMPLES)', 'Expedição (PILHA SIMPLES)', 'EXPEDIÇÃO', 'teal'),
    getAggregatedData(['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'], 'EXPEDIÇÃO (ENSAQUE)', 'Expedição (ENSAQUE)', 'EXPEDIÇÃO', 'teal'),
    getAggregatedData(['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'], 'EXPEDIÇÃO (EMBARQUE)', 'Expedição (EMBARQUE)', 'EXPEDIÇÃO', 'teal'),
    getAggregatedData(['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'], 'EMBALAGEM (COLETA / VÁCUO)', 'Embalagem (COLETA/VÁCUO)', 'EMBALAGEM', 'purple'),
  ], [dayEntries, sectorTargets, rebeneficioTarget]);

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



  // Lista de Guias e Clientes do Dia
  const dailyClientsAndGuides = useMemo(() => {
    const metaPorColabHora = (rebeneficioTarget.metaPorHora || 64) / 3;
    return dayEntries.filter(e => (e.qtddSacas > 0 || e.numGuia || e.detalhes)).map(e => {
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
  }, [dayEntries, rebeneficioTarget.metaPorHora]);

  // Análise de Motivos de Paradas do Dia
  const dailyStoppages = useMemo(() => {
    const map: Record<string, { motivo: string; horasDec: number; count: number }> = {};
    let totalIdleDec = 0;

    dayEntries.forEach(e => {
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
  }, [dayEntries]);


  // Helper de renderização: Card Total Consolidado
  const renderCardConsolidado = () => (
    <div 
      onClick={() => {
        setDashboardOperacaoFilter('ALL');
        openVolumeBreakdownModal('mes', 'ALL', 'Total Consolidado - Volume Geral');
      }}
      className={`p-4 sm:p-5 rounded-xl border transition-all cursor-pointer ${
        dashboardOperacaoFilter === 'ALL'
          ? 'bg-gradient-to-br from-slate-900 via-emerald-950/40 to-slate-900 border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg'
          : 'bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border-slate-700/80 shadow-sm hover:border-slate-600'
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Layers size={18} />
          </div>
          <div>
            <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
              Total Consolidado
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700 font-mono">
                Geral
              </span>
            </h4>
            <span className="text-[11px] text-slate-400">Consolidação global de todas as operações</span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Apontamentos Dia</span>
          <span className="text-xs font-black font-mono text-emerald-400">
            {volumeSegregado.consolidado.apontamentos} lançamentos
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3 text-center">
        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('dia', 'ALL', 'Total Consolidado - Volume do Dia'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-emerald-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo detalhado por atividade do Dia"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-emerald-300 block tracking-tight transition-colors">Volume Dia 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5 group-hover:text-emerald-200 transition-colors">
            {volumeSegregado.consolidado.dia.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('mes', 'ALL', 'Total Consolidado - Volume do Mês'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-emerald-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo detalhado por atividade do Mês"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-emerald-300 block tracking-tight transition-colors">Volume Mês 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-emerald-300 block mt-0.5 group-hover:text-emerald-200 transition-colors">
            {volumeSegregado.consolidado.mes.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('ano', 'ALL', `Total Consolidado - Acumulado do Ano (${currentYear})`); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-emerald-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo detalhado por atividade acumulado do Ano"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-emerald-300 block tracking-tight transition-colors">Acumulado Ano 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-emerald-400 block mt-0.5 group-hover:text-emerald-300 transition-colors">
            {volumeSegregado.consolidado.ano.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas ({currentYear})</span>
        </div>
      </div>
    </div>
  );

  // Helper de renderização: Card Empresa Capricornio (Própria)
  const renderCardCapricornio = () => (
    <div 
      onClick={() => {
        setDashboardOperacaoFilter('PROPRIA');
        openVolumeBreakdownModal('mes', 'PROPRIA', 'Empresa Capricornio - Produção Própria');
      }}
      className={`p-4 sm:p-5 rounded-xl border transition-all cursor-pointer ${
        dashboardOperacaoFilter === 'PROPRIA'
          ? 'bg-gradient-to-br from-slate-900 via-sky-950/40 to-slate-900 border-sky-500 ring-2 ring-sky-500/30 shadow-lg'
          : 'bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border-slate-700/80 shadow-sm hover:border-slate-600'
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
            <Building2 size={18} />
          </div>
          <div>
            <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
              Empresa Capricornio
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-700 font-mono">
                Própria
              </span>
            </h4>
            <span className="text-[11px] text-slate-400">Operações de titularidade própria</span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Participação Dia</span>
          <span className="text-xs font-black font-mono text-sky-400">
            {volumeSegregado.capricornio.shareDia}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3 text-center">
        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('dia', 'PROPRIA', 'Empresa Capricornio - Volume do Dia'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-sky-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo por atividade própria do Dia"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-sky-300 block tracking-tight transition-colors">Volume Dia 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5 group-hover:text-sky-200 transition-colors">
            {volumeSegregado.capricornio.dia.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('mes', 'PROPRIA', 'Empresa Capricornio - Volume do Mês'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-sky-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo por atividade própria do Mês"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-sky-300 block tracking-tight transition-colors">Volume Mês 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-sky-300 block mt-0.5 group-hover:text-sky-200 transition-colors">
            {volumeSegregado.capricornio.mes.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('ano', 'PROPRIA', `Empresa Capricornio - Acumulado do Ano (${currentYear})`); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-sky-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo por atividade própria acumulado do Ano"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-sky-300 block tracking-tight transition-colors">Acumulado Ano 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-sky-400 block mt-0.5 group-hover:text-sky-300 transition-colors">
            {volumeSegregado.capricornio.ano.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas ({currentYear})</span>
        </div>
      </div>
    </div>
  );

  // Helper de renderização: Card Terceiros & Parceiros (Prestação)
  const renderCardTerceiros = () => (
    <div 
      onClick={() => {
        setDashboardOperacaoFilter('TERCEIRO');
        openVolumeBreakdownModal('mes', 'TERCEIRO', 'Terceiros & Parceiros - Por Clientes');
      }}
      className={`p-4 sm:p-5 rounded-xl border transition-all cursor-pointer ${
        dashboardOperacaoFilter === 'TERCEIRO'
          ? 'bg-gradient-to-br from-slate-900 via-purple-950/40 to-slate-900 border-purple-500 ring-2 ring-purple-500/30 shadow-lg'
          : 'bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 border-slate-700/80 shadow-sm hover:border-slate-600'
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-700/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30">
            <Users size={18} />
          </div>
          <div>
            <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
              Terceiros & Parceiros
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-700 font-mono">
                Prestação
              </span>
            </h4>
            <span className="text-[11px] text-slate-400">Prestação de serviços operacionais</span>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-slate-400 block">Participação Dia</span>
          <span className="text-xs font-black font-mono text-purple-400">
            {volumeSegregado.terceiros.shareDia}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-3 text-center">
        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('dia', 'TERCEIRO', 'Terceiros & Parceiros - Volume do Dia'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-purple-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo separado por cliente e atividade do Dia"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-purple-300 block tracking-tight transition-colors">Volume Dia 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-white block mt-0.5 group-hover:text-purple-200 transition-colors">
            {volumeSegregado.terceiros.dia.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('mes', 'TERCEIRO', 'Terceiros & Parceiros - Volume do Mês'); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-purple-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo separado por cliente e atividade do Mês"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-purple-300 block tracking-tight transition-colors">Volume Mês 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-purple-300 block mt-0.5 group-hover:text-purple-200 transition-colors">
            {volumeSegregado.terceiros.mes.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas</span>
        </div>

        <div 
          onClick={(e) => { e.stopPropagation(); openVolumeBreakdownModal('ano', 'TERCEIRO', `Terceiros & Parceiros - Acumulado do Ano (${currentYear})`); }}
          className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 hover:bg-slate-800 hover:border-purple-500/60 transition-all cursor-pointer group shadow-xs active:scale-95"
          title="Clique para ver o resumo separado por cliente e atividade acumulado do Ano"
        >
          <span className="text-[9px] uppercase font-black text-slate-400 group-hover:text-purple-300 block tracking-tight transition-colors">Acumulado Ano 🔍</span>
          <span className="text-base sm:text-lg font-black font-mono text-purple-400 block mt-0.5 group-hover:text-purple-300 transition-colors">
            {volumeSegregado.terceiros.ano.toLocaleString('pt-BR')}
          </span>
          <span className="text-[9px] font-mono text-slate-500">sacas ({currentYear})</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Top Header Summary Bar with Date Selector & PDF Export */}
      <Card className="p-3.5 sm:p-4 text-white rounded-xl shadow-md bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Interactive Date Picker & Day Switchers */}
            <div className="flex items-center rounded-lg p-1 gap-0.5 shadow-inner bg-slate-950/80 border border-emerald-500/50">
              {onDateChange && (
                <button
                  type="button"
                  onClick={handlePrevDay}
                  title="Dia Anterior"
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft size={13} />
                </button>
              )}
              
              <div
                onClick={handleOpenDatePicker}
                className="flex items-center cursor-pointer group/date"
                title="Clique para abrir o calendário e selecionar uma data"
              >
                <input
                  ref={dateInputRef}
                  type="date"
                  value={selectedDate}
                  onChange={e => onDateChange && onDateChange(e.target.value)}
                  onClick={handleOpenDatePicker}
                  className="bg-transparent text-xs font-black text-emerald-300 font-mono px-1 py-0.5 border-none outline-none cursor-pointer [color-scheme:dark] [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-90 hover:[&::-webkit-calendar-picker-indicator]:opacity-100 hover:text-emerald-200 transition-colors"
                  title="Clique para abrir o calendário e selecionar uma data"
                />
              </div>

              {onDateChange && (
                <button
                  type="button"
                  onClick={handleNextDay}
                  title="Próximo Dia"
                  className="p-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  <ChevronRight size={13} />
                </button>
              )}

              {onDateChange && (
                <button
                  type="button"
                  onClick={handleToday}
                  title="Ir para Hoje"
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                >
                  Hoje
                </button>
              )}
            </div>

            {/* Filtro de Mês */}
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-emerald-500/50 rounded-lg px-2 py-1 shadow-inner">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Mês:</span>
              <select
                value={selectedMonth}
                onChange={e => handleMonthFilterChange(e.target.value)}
                className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                title="Filtrar por Mês"
              >
                {MONTHS_LIST.map(m => (
                  <option key={m.value} value={m.value} className="bg-slate-900 text-white">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro de Ano */}
            <div className="flex items-center gap-1.5 bg-slate-950/80 border border-emerald-500/50 rounded-lg px-2 py-1 shadow-inner">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Ano:</span>
              <select
                value={selectedYear}
                onChange={e => handleYearFilterChange(e.target.value)}
                className="bg-slate-900 text-xs font-bold text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-slate-700 outline-none cursor-pointer hover:border-emerald-500/70 transition-colors"
                title="Filtrar por Ano"
              >
                {availableYears.map(yr => (
                  <option key={yr} value={yr} className="bg-slate-900 text-white">
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Metric Blocks Padronizados (Mesma Altura e Alinhamento) & Ações */}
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

            {/* Meta Rebenefício / Hora */}
            <div className="h-14 px-3 py-1.5 rounded-xl text-center bg-slate-800/90 border border-slate-700 flex flex-col justify-center min-w-[130px]">
              <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold block">
                Meta Rebenefício/Hora
              </span>
              <span className="text-sm sm:text-base font-black text-emerald-400 font-mono mt-0.5">
                {rebeneficioTarget.metaPorHora} <span className="text-[10px] font-normal text-slate-400">sc/h</span>
              </span>
            </div>

            {/* Ritmo Médio Geral do Dia */}
            <div className="h-14 px-3 py-1.5 rounded-xl text-center bg-slate-800/90 border border-slate-700 flex flex-col justify-center min-w-[130px]">
              <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold flex items-center justify-center gap-1">
                <Zap size={10} className="text-emerald-400" /> Ritmo Geral
              </span>
              <span className="text-sm sm:text-base font-black text-emerald-400 font-mono mt-0.5">
                {dailyOverallMetrics.mediaSacasPorHora} <span className="text-[10px] font-normal text-slate-400">sc/h</span>
              </span>
            </div>

            {/* Horas Prod vs Paradas */}
            <div className="h-14 px-3 py-1.5 rounded-xl text-center bg-slate-800/90 border border-slate-700 flex flex-col justify-center min-w-[130px] hidden sm:flex">
              <span className="text-[9px] uppercase tracking-wider text-slate-300 font-bold block">
                Horas Prod. / Parada
              </span>
              <span className="text-xs sm:text-sm font-black text-slate-200 font-mono flex items-center justify-center gap-1 mt-0.5">
                <span className="text-emerald-400">{dailyOverallMetrics.totalHorasProd}</span>
                <span className="text-slate-500">/</span>
                <span className="text-amber-400">{dailyOverallMetrics.totalHorasSemProd}</span>
              </span>
            </div>

            {/* Movimentação do Dia */}
            <div className="h-14 px-3.5 py-1.5 rounded-xl text-center shadow-sm bg-emerald-950/90 border border-emerald-600/60 flex flex-col justify-center min-w-[140px]">
              <span className="text-[9px] uppercase tracking-wider text-emerald-300 font-bold block">
                Movimentação do Dia
              </span>
              <span className="text-sm sm:text-base font-black text-white font-mono mt-0.5">
                {volumeDiaTotal.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-emerald-200">sc</span>
              </span>
            </div>

            {/* Botão de Fechamento Diário Executivo em 1 Clique (WhatsApp / PDF / Excel) */}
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

            {/* Botão de Exportar Boletim Diário Oficial (PDF) */}
            <button
              type="button"
              onClick={handleExportBoletimPDF}
              className="h-14 px-3.5 py-1.5 rounded-xl font-bold text-xs shadow-md bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white flex items-center gap-2 transition-all cursor-pointer border border-emerald-400/50 active:scale-95 group"
              title="Gerar e Baixar Boletim Diário de Produção Armazém em PDF Oficial"
            >
              <div className="p-1.5 rounded-lg bg-emerald-700/60 text-white group-hover:bg-emerald-600 transition-colors">
                <FileText size={16} />
              </div>
              <div className="text-left flex flex-col justify-center leading-tight">
                <span className="text-[9px] uppercase tracking-wider text-emerald-200 font-bold">Relatório Oficial</span>
                <span className="text-xs font-black text-white">Boletim Diário</span>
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

        <div className="text-[11px] font-mono text-slate-400 pr-1 hidden lg:block">
          {dashboardOperacaoFilter === 'ALL' && 'Visualizando total consolidado de todas as operações'}
          {dashboardOperacaoFilter === 'PROPRIA' && 'Visualizando exclusivamente operações próprias da Empresa Capricornio'}
          {dashboardOperacaoFilter === 'TERCEIRO' && 'Visualizando exclusivamente prestação de serviços para Terceiros'}
        </div>
      </div>



      {/* 3 Cards de Volumes Segregados (Geral, Capricornio e Terceiros) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {renderCardConsolidado()}
        {renderCardCapricornio()}
        {renderCardTerceiros()}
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

        {/* 2 Painéis de Destaque: CAPRICORNIO e TERCEIROS (Volumes do dia, Volumes do mês, Acumulado ano) */}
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
                {graficoComparativoEscopo === 'dia' ? `${volumeSegregado.capricornio.shareDia}% do dia` : graficoComparativoEscopo === 'mes' ? `${volumeSegregado.capricornio.shareMes}% do mês` : `${volumeSegregado.capricornio.shareAno}% do ano`}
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
                {graficoComparativoEscopo === 'dia' ? `${volumeSegregado.terceiros.shareDia}% do dia` : graficoComparativoEscopo === 'mes' ? `${volumeSegregado.terceiros.shareMes}% do mês` : `${volumeSegregado.terceiros.shareAno}% do ano`}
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

        {/* Gráfico de Barras */}
        <div className="h-[250px] w-full mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={comparativoPeriodoData}
              margin={{ top: 20, right: 35, left: 15, bottom: 5 }}
              barCategoryGap={graficoComparativoEscopo === 'ano' ? '15%' : '35%'}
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
                width={65}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <Tooltip 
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
              <Bar dataKey="Capricornio" fill="#0284c7" radius={[4, 4, 0, 0]} maxBarSize={graficoComparativoEscopo === 'ano' ? 32 : 65}>
                <LabelList 
                  dataKey="Capricornio" 
                  position="top" 
                  formatter={(v: any) => v > 0 ? (graficoComparativoEscopo === 'ano' ? (v >= 1000 ? `${Math.round(v/1000)}k` : String(v)) : Number(v).toLocaleString('pt-BR')) : ''}
                  style={{ fontSize: 10, fontWeight: 800, fill: '#0284c7' }}
                />
              </Bar>
              <Bar dataKey="Terceiros" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={graficoComparativoEscopo === 'ano' ? 32 : 65}>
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

      {/* 8 Activity Result Cards Grid (Organized in 2x4 responsive grid) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
        {sectorCards.map((card, idx) => {
          const isRepasseCard = card.title.toUpperCase().includes('REPASSE');
          const isRecebimentoCard = card.title.toUpperCase().includes('RECEBIMENTO');
          const theme = getSectorThemeStyles(card.themeColor, card.title);

          return (
            <div 
              key={idx} 
              className={`rounded-2xl overflow-hidden flex flex-col justify-between border bg-slate-900/90 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${theme.border}`}
            >
              {/* Card Header (Modern, sleek, with Icon and Category pill) */}
              <div className={`p-3 border-b border-slate-800 bg-gradient-to-r ${theme.headerBg} flex items-center justify-between gap-2`}>
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`p-1.5 rounded-lg border ${theme.accentBadge} shrink-0`}>
                    {getSectorIcon(card.title)}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-black text-xs sm:text-[13px] tracking-wide uppercase text-white truncate" title={card.title}>
                      {card.title}
                    </h4>
                  </div>
                </div>

                {/* Status Indicator Pill */}
                <div className="shrink-0">
                  {card.producaoTotal > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-bold font-mono px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 shadow-xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {card.apontamentosCount && card.apontamentosCount > 1 
                        ? `${card.apontamentosCount} reg.` 
                        : 'Ativo'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[9.5px] font-medium font-mono px-2 py-0.5 rounded-full bg-slate-950/60 text-slate-400 border border-slate-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                      Ocioso
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                
                {/* Hero Metrics: Volume Realizado & Ritmo Médio */}
                <div className="bg-slate-950/60 rounded-xl p-3 border border-slate-800/80 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">
                      {isRepasseCard ? 'Repasse Total' : isRecebimentoCard ? 'Recebimento Total' : 'Produção Total'}
                    </span>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className={`text-2xl font-black font-mono tracking-tight ${
                        card.producaoTotal > 0 ? theme.primaryText : 'text-slate-400'
                      }`}>
                        {card.producaoTotal.toLocaleString('pt-BR')}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">sacas</span>
                    </div>
                  </div>

                  <div className="text-right border-l border-slate-800 pl-3">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">
                      Ritmo Médio
                    </span>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      <Zap size={13} className={card.qtddSacaHora > 0 ? 'text-amber-400' : 'text-slate-600'} />
                      <span className={`text-base font-black font-mono ${
                        card.qtddSacaHora > 0 ? 'text-white' : 'text-slate-500'
                      }`}>
                        {card.qtddSacaHora > 0 ? card.qtddSacaHora : '0'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">sc/h</span>
                    </div>
                  </div>
                </div>

                {/* Barra de Progresso da Meta (quando houver meta diária configurada) */}
                {card.hasTarget && (card.metaDiaria || 0) > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Target size={11} className="text-slate-400" />
                        Meta: <span className="font-mono text-slate-200">{card.metaDiaria?.toLocaleString('pt-BR')} sc</span>
                      </span>
                      <span className={`font-mono font-black ${
                        (card.progressoMeta || 0) >= 100 
                          ? 'text-emerald-400' 
                          : (card.progressoMeta || 0) >= 70 
                          ? 'text-amber-400' 
                          : 'text-slate-400'
                      }`}>
                        {card.progressoMeta || 0}% atingido
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 bg-gradient-to-r ${theme.barColor}`}
                        style={{ width: `${Math.min(100, card.progressoMeta || 0)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* 4 Blocos de Indicadores Operacionais */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {/* Horas com Produção */}
                  <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                      <Clock size={10} className="text-emerald-400" />
                      <span>Horas c/ Prod.</span>
                    </div>
                    <span className={`text-sm font-black font-mono mt-1 ${
                      card.horasComProd !== '00:00' ? 'text-emerald-300' : 'text-slate-400'
                    }`}>
                      {card.horasComProd}
                    </span>
                  </div>

                  {/* Horas sem Produção */}
                  <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                      <PauseCircle size={10} className={card.horasSemProd !== '00:00' && card.producaoTotal > 0 ? 'text-amber-400' : 'text-slate-500'} />
                      <span>Horas s/ Prod.</span>
                    </div>
                    <span className={`text-sm font-black font-mono mt-1 ${
                      card.horasSemProd !== '00:00' && card.producaoTotal > 0 
                        ? 'text-amber-400 font-bold' 
                        : card.horasSemProd !== '00:00'
                        ? 'text-slate-300 font-bold'
                        : 'text-slate-400'
                    }`}>
                      {card.horasSemProd}
                    </span>
                  </div>

                  {/* Colaboradores */}
                  <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                      <Users size={10} className="text-sky-400" />
                      <span>Colaboradores</span>
                    </div>
                    <span className="text-sm font-black font-mono text-slate-200 mt-1">
                      {card.colaboradores} <span className="text-[10px] font-normal text-slate-400">colab.</span>
                    </span>
                  </div>

                  {/* Eficiência ou Taxa de Utilização */}
                  <div className="p-2 rounded-xl bg-slate-950/50 border border-slate-800/80 flex flex-col justify-between">
                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase truncate">
                      <TrendingUp size={10} className="text-purple-400" />
                      <span>{card.category === 'REBENEFÍCIO' ? 'Eficiência' : 'Taxa Utilização'}</span>
                    </div>
                    <span className={`text-sm font-black font-mono mt-1 ${
                      card.eficiencia >= 70 
                        ? 'text-emerald-400' 
                        : card.eficiencia > 0 
                        ? 'text-amber-400' 
                        : 'text-slate-400'
                    }`}>
                      {card.eficiencia}%
                    </span>
                  </div>
                </div>

                {/* Rodapé do Card: Status da Operação & Observações */}
                <div className="pt-2 border-t border-slate-800/90 space-y-1.5">
                  {/* Linha de Status / Meta */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                      Status Operacional
                    </span>
                    
                    {card.statusType === 'repasse' ? (
                      <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 text-rose-300 bg-rose-950/60 border border-rose-800/80 font-mono">
                        <TrendingDown size={10} /> {card.statusText}
                      </span>
                    ) : card.statusType === 'success' ? (
                      <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 text-emerald-300 bg-emerald-950/60 border border-emerald-800/80 font-mono">
                        <CheckCircle2 size={10} /> {card.statusText}
                      </span>
                    ) : card.statusType === 'warning' ? (
                      <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 text-amber-300 bg-amber-950/60 border border-amber-800/80 font-mono">
                        <AlertTriangle size={10} /> {card.statusText}
                      </span>
                    ) : card.statusType === 'danger' ? (
                      <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 text-rose-300 bg-rose-950/60 border border-rose-800/80 font-mono">
                        <AlertCircle size={10} /> {card.statusText}
                      </span>
                    ) : (
                      <span className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full text-slate-400 bg-slate-950/80 border border-slate-800 font-mono">
                        {card.statusText}
                      </span>
                    )}
                  </div>

                  {/* Clientes ou Observação */}
                  {card.detalhes && card.detalhes !== 'SEM MOVIMENTAÇÕES NO DIA' ? (
                    <div className="p-2 rounded-lg bg-slate-950/80 border border-amber-500/20 text-slate-300 text-[10.5px] font-medium leading-relaxed">
                      <div className="flex items-start gap-1.5">
                        <FileText size={12} className="text-amber-400 shrink-0 mt-0.5" />
                        <p className="line-clamp-2" title={card.detalhes}>
                          {card.detalhes}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-400 italic px-1 flex items-center gap-1">
                      <span>Sem observações ou paradas no dia</span>
                    </div>
                  )}
                </div>

              </div>
            </div>
          );
        })}
      </div>

      {/* Two Horizontal Charts: Volume do Dia & Pódio da Semana (Optimized height h-[255px]) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        {/* Chart 1: Volume de Movimentação do Dia */}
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
              Volume de Movimentação do Dia
            </h4>
            <span className={`text-[11px] font-bold font-mono ${
              highContrast ? 'text-black dark:text-white font-black' : 'text-slate-500'
            }`}>
              Total: {volumeDiaTotal.toLocaleString('pt-BR')} sc
            </span>
          </div>

          <div className="h-[255px] w-full">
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

          <div className="h-[255px] w-full">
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
                name="producao" 
              />
              <Line 
                type="monotone" 
                dataKey="repasse" 
                stroke="#ef4444" 
                strokeWidth={2.5} 
                dot={{ r: 3, strokeWidth: 1, fill: '#ef4444' }} 
                activeDot={{ r: 6 }} 
                name="repasse" 
              />
              <Line 
                type="monotone" 
                dataKey="meta" 
                stroke="#10b981" 
                strokeWidth={1.5} 
                strokeDasharray="4 4" 
                dot={false} 
                name="meta" 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>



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
    </div>
  );
};

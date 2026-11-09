import { ProductionEntry, WarehouseActivity, WarehouseSector, ProductionStopItem, ProductionStopType } from '../types';
import {
  timeToHours,
  hoursToTime,
  parseDateSafe,
  loadRebeneficioTarget,
  ACTIVITY_SECTOR_MAP,
  formatStopDuration,
  stopMinutesToHHMM,
  calculateStopDurationMinutes,
} from './warehouseData';

export interface DailyShiftSummary {
  shiftId: string;
  shiftName: string;
  volume: number;
  weightKg: number;
  volumeCap: number;
  volumeTerc: number;
  horasProdDec: number;
  horasProdStr: string;
  horasSemProdDec: number;
  horasSemProdStr: string;
  tempoParadaMinutos: number;
  tempoParadaStr: string;
  paradasNaoPlanejadasMinutos: number;
  paradasNaoPlanejadasStr: string;
  paradasCount: number;
  motivosParadas: string[];
  ritmoMedio: number;
  colaboradoresCount: number;
  apontamentosCount: number;
}

export interface ActivityShiftDetail {
  shiftName: string;
  volume: number;
  weightKg: number;
  horasProdDec: number;
  horasProdStr: string;
  horasSemProdDec: number;
  horasSemProdStr: string;
  tempoParadaMinutos: number;
  tempoParadaStr: string;
  paradasNaoPlanejadasMinutos: number;
  paradasNaoPlanejadasStr: string;
  paradasCount: number;
  motivosParadas: string[];
  ritmo: number;
  colaboradores: number;
  numGuias: number;
  apontamentosCount: number;
}

export interface ConsolidatedActivity {
  key: string;
  title: string;
  category: string;
  themeColor: string;
  totalVolume: number;
  totalWeightKg: number;
  horasProdDec: number;
  horasProdStr: string;
  horasSemProdDec: number;
  horasSemProdStr: string;
  tempoParadaMinutos: number;
  tempoParadaStr: string;
  paradasNaoPlanejadasMinutos: number;
  paradasNaoPlanejadasStr: string;
  paradas: ProductionStopItem[];
  motivosParadas: string[];
  ritmoConsolidado: number;
  colaboradoresTotal: number;
  apontamentosCount: number;
  statusText: string;
  statusType: 'success' | 'warning' | 'danger' | 'neutral' | 'repasse';
  detalhes: string;
  metaDiaria?: number;
  progressoMeta?: number;
  targetAtingida?: boolean;
  byShift: Record<string, ActivityShiftDetail>;
  shiftBreakdown: ActivityShiftDetail[];
}

export interface ConsolidatedGuideItem {
  id: string;
  data: string;
  shiftName: string;
  atividade: string;
  setor: string;
  numGuia: string;
  volume: number;
  weightKg: number;
  tipoOperacao: 'PROPRIA' | 'TERCEIRO';
  clienteTerceiro?: string;
  horasProducao: string;
  horasSemProducao: string;
  motivoParada?: string;
  detalhes?: string;
  numColab?: number;
}

export interface ThirdPartyClientSummary {
  cliente: string;
  volumeDia: number;
  volumeMes: number;
  volumeAno: number;
  shareDia: number;
  apontamentosDia: number;
}

export interface RealStoppageItem {
  id: string;
  shiftName: string;
  setor: string;
  atividade: string;
  tempo: string;
  tempoDec: number;
  durationMinutes?: number;
  startTime?: string;
  endTime?: string;
  type?: ProductionStopType;
  motivo: string;
  isRealStoppage: boolean;
  tipo: 'PARADA_REAL' | 'SEM_PROGRAMACAO' | 'SEM_MOVIMENTACAO';
}

export interface DailyProductionConsolidated {
  referenceDate: string;
  isPeriod: boolean;
  startDate?: string;
  endDate?: string;
  periodoStr: string;

  selectedShiftFilter: string;
  availableShifts: string[];

  totals: {
    volumeTotalDia: number;
    volumeTotalKg: number;
    totalApontamentos: number;
    horasProdutivasTotalDec: number;
    horasProdutivasTotalStr: string;
    horasSemProdTotalDec: number;
    horasSemProdTotalStr: string;
    colaboradoresUnicosTotal: number;
    ritmoConsolidadoGeral: number;
  };

  ownership: {
    capricornio: {
      dia: number;
      mes: number;
      ano: number;
      apontamentos: number;
      shareDia: number;
      shareMes: number;
      shareAno: number;
    };
    terceiros: {
      dia: number;
      mes: number;
      ano: number;
      apontamentos: number;
      shareDia: number;
      shareMes: number;
      shareAno: number;
    };
    total: {
      dia: number;
      mes: number;
      ano: number;
      apontamentos: number;
    };
    isBalanced: boolean;
    divergenceSacas: number;
  };

  shifts: DailyShiftSummary[];
  activities: ConsolidatedActivity[];
  guides: ConsolidatedGuideItem[];

  thirdParties: {
    clients: ThirdPartyClientSummary[];
    dailyMovements: ConsolidatedGuideItem[];
    totalDia: number;
    totalMes: number;
    totalAno: number;
  };

  rebeneficio: {
    producaoLiquida: number;
    repasse: number;
    producaoBruta: number;
    metaDiaria: number;
    atingimentoPercent: number;
    metaAtingida: boolean;
    taxaRetrabalhoPercent: number;
    mediaDiariaMes: number;
    acumuladoMes: number;
    diasComProducao: number;
    diasMetaAtingida: number;
    diasAbaixoMeta: number;
    repasseAcumuladoMes: number;
    monthlyDays: Array<{
      data: string;
      diaStr: string;
      producao: number;
      repasse: number;
      meta: number;
      atingiuMeta: boolean;
      temOperacao: boolean;
    }>;
    resumoSemOperacao?: string;
  };

  stoppages: {
    all: RealStoppageItem[];
    realStoppages: RealStoppageItem[];
    unplannedStoppages: RealStoppageItem[];
    plannedStoppages: RealStoppageItem[];
    unprogrammed: RealStoppageItem[];
    totalTempoRealStr: string;
    totalTempoRealDec: number;
    totalParadasMinutos: number;
    totalParadasStr: string;
    totalParadasNaoPlanejadasMinutos: number;
    totalParadasNaoPlanejadasStr: string;
  };

  weeklyRanking: Array<{
    name: string;
    volume: number;
    weightKg: number;
    sharePercent: number;
  }>;
  semanaPeriodoStr: string;

  annualEvolution: Array<{
    monthNum: string;
    monthLabel: string;
    capricornio: number;
    terceiros: number;
    total: number;
  }>;
}

export interface DailyProductionOptions {
  shiftFilter?: string;
  isPeriod?: boolean;
  startDate?: string;
  endDate?: string;
  metaDiaria?: number;
}

export const getCleanSacas = (c: ProductionEntry): number => {
  const val = Number(c.qtddSacas);
  if (isNaN(val) || val <= 0) return 0;
  if (val > 1000000) {
    const s = String(val);
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  }
  return Math.round(val);
};

export function normalizeShiftName(turno?: string): string {
  if (!turno) return '1º Turno';
  const clean = turno.trim();
  if (/^1[º°a-z\s]*$/i.test(clean) || clean.toLowerCase() === 'turno 1' || clean === '1') {
    return '1º Turno';
  }
  if (/^2[º°a-z\s]*$/i.test(clean) || clean.toLowerCase() === 'turno 2' || clean === '2') {
    return '2º Turno';
  }
  if (/^3[º°a-z\s]*$/i.test(clean) || clean.toLowerCase() === 'turno 3' || clean === '3') {
    return '3º Turno';
  }
  return clean;
}

export function formatDateBR(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

export function formatNumberBR(num?: number | null): string {
  if (num === undefined || num === null || isNaN(num)) return '0';
  return Math.round(num).toLocaleString('pt-BR');
}

export const CANONICAL_ACTIVITIES_CONFIG = [
  { key: 'RECEBIMENTO', title: 'RECEBIMENTO', category: 'RECEBIMENTO', themeColor: 'emerald', match: ['RECEBIMENTO', 'DESCARGA'] },
  { key: 'REBENEFICIO_PRODUCAO', title: 'REBENEFÍCIO (PRODUÇÃO)', category: 'REBENEFÍCIO', themeColor: 'amber', match: ['REBENEFÍCIO (PRODUÇÃO)', 'REBENEFICIO (PRODUCAO)', 'REBENEFÍCIO', 'REBENEFICIO', 'MAQUINAÇÃO', 'MAQUINACAO'] },
  { key: 'REBENEFICIO_REPASSE', title: 'REBENEFÍCIO (REPASSE)', category: 'REBENEFÍCIO', themeColor: 'rose', match: ['REBENEFÍCIO (REPASSE)', 'REBENEFICIO (REPASSE)', 'REPASSE'] },
  { key: 'EMBALAGEM_STICKERS', title: 'EMBALAGEM (STICKERS / VDP)', category: 'EMBALAGEM', themeColor: 'purple', match: ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'] },
  { key: 'EXPEDICAO_PILHA', title: 'EXPEDIÇÃO (PILHA SIMPLES)', category: 'EXPEDIÇÃO', themeColor: 'teal', match: ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'] },
  { key: 'EXPEDICAO_ENSAQUE', title: 'EXPEDIÇÃO (ENSAQUE)', category: 'EXPEDIÇÃO', themeColor: 'teal', match: ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'] },
  { key: 'EXPEDICAO_EMBARQUE', title: 'EXPEDIÇÃO (EMBARQUE)', category: 'EXPEDIÇÃO', themeColor: 'cyan', match: ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'] },
  { key: 'EMBALAGEM_COLETA', title: 'EMBALAGEM (COLETA / VÁCUO)', category: 'EMBALAGEM', themeColor: 'purple', match: ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'] },
];

/**
 * Motor central de consolidação de produção diária e por múltiplos turnos.
 * ÚNICA fonte de verdade compartilhada entre Dashboard e PDF.
 */
export function getDailyProductionSummary(
  entries: ProductionEntry[],
  referenceDateStr?: string,
  options?: DailyProductionOptions
): DailyProductionConsolidated {
  const currentDate = referenceDateStr || new Date().toISOString().slice(0, 10);
  const isPeriod = Boolean(options?.isPeriod && options?.startDate && options?.endDate);
  const startDate = isPeriod ? (options?.startDate || currentDate) : currentDate;
  const endDate = isPeriod ? (options?.endDate || currentDate) : currentDate;
  const selectedShiftFilter = options?.shiftFilter || 'ALL';

  const currentMonth = currentDate.slice(0, 7);
  const currentYear = currentDate.slice(0, 4);

  // 1. Filtragem de base por data (sempre busca TODOS os turnos da data)
  const allEntriesForDate = isPeriod
    ? entries.filter(e => e.data && e.data >= startDate && e.data <= endDate)
    : entries.filter(e => e.data === currentDate);

  // Identificação dinâmica de turnos presentes na data
  const shiftSet = new Set<string>();
  allEntriesForDate.forEach(e => {
    shiftSet.add(normalizeShiftName(e.turno));
  });

  const availableShifts = Array.from(shiftSet).sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
    if (numA !== numB) return numA - numB;
    return a.localeCompare(b);
  });
  if (availableShifts.length === 0) {
    availableShifts.push('1º Turno');
  }

  // 2. Filtro operacional de turno (visão sem alterar os acumulados de mês/ano)
  const activeEntries = (selectedShiftFilter && selectedShiftFilter !== 'ALL' && selectedShiftFilter !== 'TODOS')
    ? allEntriesForDate.filter(e => normalizeShiftName(e.turno) === selectedShiftFilter)
    : allEntriesForDate;

  // Acumulados de Mês e Ano (sempre consolidados até a data de referência para reproducibilidade histórica)
  const monthEntries = entries.filter(e => e.data && e.data.startsWith(currentMonth) && e.data <= currentDate);
  const yearEntries = entries.filter(e => e.data && e.data.startsWith(currentYear) && e.data <= currentDate);

  // 3. Titularidade: Capricórnio (Própria) vs Terceiros
  const isTerceiro = (e: ProductionEntry) => e.tipoOperacao === 'TERCEIRO' || Boolean(e.clienteTerceiro && e.clienteTerceiro.trim() !== '');

  const capDia = activeEntries.filter(e => !isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const tercDia = activeEntries.filter(e => isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const totalDia = capDia + tercDia;

  const capMes = monthEntries.filter(e => !isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const tercMes = monthEntries.filter(e => isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const totalMes = capMes + tercMes;

  const capAno = yearEntries.filter(e => !isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const tercAno = yearEntries.filter(e => isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
  const totalAno = capAno + tercAno;

  const capApontamentos = activeEntries.filter(e => !isTerceiro(e)).length;
  const tercApontamentos = activeEntries.filter(e => isTerceiro(e)).length;

  const capShareDia = totalDia > 0 ? Number(((capDia / totalDia) * 100).toFixed(1)) : 0;
  const tercShareDia = totalDia > 0 ? Number(((tercDia / totalDia) * 100).toFixed(1)) : 0;
  const capShareMes = totalMes > 0 ? Number(((capMes / totalMes) * 100).toFixed(1)) : 0;
  const tercShareMes = totalMes > 0 ? Number(((tercMes / totalMes) * 100).toFixed(1)) : 0;
  const capShareAno = totalAno > 0 ? Number(((capAno / totalAno) * 100).toFixed(1)) : 0;
  const tercShareAno = totalAno > 0 ? Number(((tercAno / totalAno) * 100).toFixed(1)) : 0;

  const isBalanced = (capDia + tercDia === totalDia);
  const divergenceSacas = Math.abs(totalDia - (capDia + tercDia));

  // 4. Consolidação por Turno (ShiftSummary)
  const shifts: DailyShiftSummary[] = availableShifts.map(sName => {
    const sEntries = allEntriesForDate.filter(e => normalizeShiftName(e.turno) === sName);
    const vol = sEntries.reduce((acc, c) => acc + getCleanSacas(c), 0);
    const volCap = sEntries.filter(e => !isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
    const volTerc = sEntries.filter(e => isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
    const hProd = sEntries.reduce((acc, c) => acc + timeToHours(c.horasProducao || '00:00'), 0);
    const hSemProd = sEntries.reduce((acc, c) => acc + timeToHours(c.horasSemProducao || '00:00'), 0);
    const colab = sEntries.length > 0 ? Math.max(...sEntries.map(e => e.numColab || 0), 0) : 0;
    const ritmo = hProd > 0 ? Math.round(vol / hProd) : 0;

    // Consolidação de paradas estruturadas do turno
    const sReasonsSet = new Set<string>();
    let sTempoParadaMinutos = 0;
    let sParadasNaoPlanejadasMinutos = 0;
    let sParadasCount = 0;

    sEntries.forEach(e => {
      if (e.paradas && Array.isArray(e.paradas) && e.paradas.length > 0) {
        e.paradas.forEach(p => {
          sParadasCount += 1;
          const dur = p.durationMinutes || calculateStopDurationMinutes(p.startTime, p.endTime);
          sTempoParadaMinutos += dur;
          if (p.type === 'Não Planejada') {
            sParadasNaoPlanejadasMinutos += dur;
          }
          if (p.reason) sReasonsSet.add(p.reason.trim());
        });
      } else {
        const hSem = timeToHours(e.horasSemProducao || '00:00');
        const mins = Math.round(hSem * 60);
        if (mins > 0 && e.motivoParada) {
          sParadasCount += 1;
          sTempoParadaMinutos += mins;
          sParadasNaoPlanejadasMinutos += mins;
          sReasonsSet.add(e.motivoParada.trim());
        }
      }
    });

    return {
      shiftId: sName,
      shiftName: sName,
      volume: vol,
      weightKg: vol * 60,
      volumeCap: volCap,
      volumeTerc: volTerc,
      horasProdDec: hProd,
      horasProdStr: hoursToTime(hProd),
      horasSemProdDec: hSemProd,
      horasSemProdStr: hoursToTime(hSemProd),
      tempoParadaMinutos: sTempoParadaMinutos,
      tempoParadaStr: formatStopDuration(sTempoParadaMinutos),
      paradasNaoPlanejadasMinutos: sParadasNaoPlanejadasMinutos,
      paradasNaoPlanejadasStr: formatStopDuration(sParadasNaoPlanejadasMinutos),
      paradasCount: sParadasCount,
      motivosParadas: Array.from(sReasonsSet),
      ritmoMedio: ritmo,
      colaboradoresCount: colab,
      apontamentosCount: sEntries.length,
    };
  });

  // 5. Consolidação das 8 Atividades Canônicas (com quebra por turno)
  const targetRebenDiaria = options?.metaDiaria ?? (loadRebeneficioTarget()?.metaDiaria || 800);

  const activities: ConsolidatedActivity[] = CANONICAL_ACTIVITIES_CONFIG.map(cfg => {
    const matched = activeEntries.filter(e => {
      const actUpper = (e.atividade || '').toUpperCase();
      if (cfg.key === 'REBENEFICIO_PRODUCAO' && actUpper.includes('REPASSE')) {
        return false;
      }
      return cfg.match.some(m => actUpper.includes(m.toUpperCase()));
    });

    const isRebeneficioProd = cfg.key === 'REBENEFICIO_PRODUCAO';
    const isRepasse = cfg.key === 'REBENEFICIO_REPASSE';
    const isRecebimento = cfg.key === 'RECEBIMENTO';
    const isEmbalagem = cfg.category === 'EMBALAGEM';

    const totalVolume = matched.reduce((acc, c) => acc + getCleanSacas(c), 0);
    const totalWeightKg = totalVolume * 60;

    let horasProdDec = 0;
    let horasSemProdDec = 0;
    let colaboradoresTotal = 0;

    if (isEmbalagem) {
      const rawHorasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      const entryWithJornada = matched.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00') ||
        activeEntries.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00');
      const jornadaD8 = entryWithJornada ? timeToHours(entryWithJornada.jornadaTotal!) : 8.8;
      horasProdDec = Math.min(jornadaD8, rawHorasProd);
      horasSemProdDec = Math.max(0, jornadaD8 - horasProdDec);
      colaboradoresTotal = matched.length > 0 ? Math.max(...matched.map(m => m.numColab || 0), 1) : 0;
    } else {
      horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
      colaboradoresTotal = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
    }

    // REGRA CRÍTICA: Ritmo médio ponderado = volume_total / horas_produtivas_totais (NUNCA média simples)
    const ritmoConsolidado = horasProdDec > 0 ? Math.round(totalVolume / horasProdDec) : 0;

    // Agregação de paradas da atividade no dia
    const actStops: ProductionStopItem[] = [];
    const actReasonsSet = new Set<string>();
    let actTempoParadaMinutos = 0;
    let actParadasNaoPlanejadasMinutos = 0;

    matched.forEach(e => {
      if (e.paradas && Array.isArray(e.paradas) && e.paradas.length > 0) {
        e.paradas.forEach(p => {
          actStops.push(p);
          const dur = p.durationMinutes || calculateStopDurationMinutes(p.startTime, p.endTime);
          actTempoParadaMinutos += dur;
          if (p.type === 'Não Planejada') {
            actParadasNaoPlanejadasMinutos += dur;
          }
          if (p.reason) actReasonsSet.add(p.reason.trim());
        });
      } else {
        const hSem = timeToHours(e.horasSemProducao || '00:00');
        const mins = Math.round(hSem * 60);
        if (mins > 0 && e.motivoParada) {
          actTempoParadaMinutos += mins;
          actParadasNaoPlanejadasMinutos += mins;
          actReasonsSet.add(e.motivoParada.trim());
        }
      }
    });

    // Breakdown por turno desta atividade
    const byShift: Record<string, ActivityShiftDetail> = {};
    const shiftBreakdown: ActivityShiftDetail[] = availableShifts.map(sName => {
      const sMatched = matched.filter(e => normalizeShiftName(e.turno) === sName);
      const sVol = sMatched.reduce((acc, c) => acc + getCleanSacas(c), 0);
      const sHProd = sMatched.reduce((acc, c) => acc + timeToHours(c.horasProducao || '00:00'), 0);
      const sHSem = sMatched.reduce((acc, c) => acc + timeToHours(c.horasSemProducao || '00:00'), 0);
      const sColab = sMatched.length > 0 ? Math.max(...sMatched.map(c => c.numColab || 0), 0) : 0;
      const sRitmo = sHProd > 0 ? Math.round(sVol / sHProd) : 0;
      const guiasCount = new Set(sMatched.map(c => c.numGuia).filter(Boolean)).size;

      // Paradas desta atividade neste turno
      const sShiftReasonsSet = new Set<string>();
      let sShiftTempoParadaMinutos = 0;
      let sShiftParadasNaoPlanejadasMinutos = 0;
      let sShiftParadasCount = 0;

      sMatched.forEach(e => {
        if (e.paradas && Array.isArray(e.paradas) && e.paradas.length > 0) {
          e.paradas.forEach(p => {
            sShiftParadasCount += 1;
            const dur = p.durationMinutes || calculateStopDurationMinutes(p.startTime, p.endTime);
            sShiftTempoParadaMinutos += dur;
            if (p.type === 'Não Planejada') {
              sShiftParadasNaoPlanejadasMinutos += dur;
            }
            if (p.reason) sShiftReasonsSet.add(p.reason.trim());
          });
        } else {
          const hSem = timeToHours(e.horasSemProducao || '00:00');
          const mins = Math.round(hSem * 60);
          if (mins > 0 && e.motivoParada) {
            sShiftParadasCount += 1;
            sShiftTempoParadaMinutos += mins;
            sShiftParadasNaoPlanejadasMinutos += mins;
            sShiftReasonsSet.add(e.motivoParada.trim());
          }
        }
      });

      const detail: ActivityShiftDetail = {
        shiftName: sName,
        volume: sVol,
        weightKg: sVol * 60,
        horasProdDec: sHProd,
        horasProdStr: hoursToTime(sHProd),
        horasSemProdDec: sHSem,
        horasSemProdStr: hoursToTime(sHSem),
        tempoParadaMinutos: sShiftTempoParadaMinutos,
        tempoParadaStr: formatStopDuration(sShiftTempoParadaMinutos),
        paradasNaoPlanejadasMinutos: sShiftParadasNaoPlanejadasMinutos,
        paradasNaoPlanejadasStr: formatStopDuration(sShiftParadasNaoPlanejadasMinutos),
        paradasCount: sShiftParadasCount,
        motivosParadas: Array.from(sShiftReasonsSet),
        ritmo: sRitmo,
        colaboradores: sColab,
        numGuias: guiasCount,
        apontamentosCount: sMatched.length,
      };
      byShift[sName] = detail;
      return detail;
    });

    const rawDetalhes = Array.from(new Set(
      matched.map(m => {
        const parts: string[] = [];
        if (m.clienteTerceiro) parts.push(`Cliente: ${m.clienteTerceiro}`);
        if (m.numGuia) parts.push(`Guia: ${m.numGuia}`);
        if (m.detalhes && m.detalhes !== '-' && m.detalhes !== 'SEM MOVIMENTAÇÕES NO DIA') parts.push(m.detalhes);
        if (m.motivoParada) parts.push(`[Parada: ${m.motivoParada}]`);
        return parts.join(' | ');
      }).filter(Boolean)
    )).join('; ');

    const detalhes = rawDetalhes.trim() || (totalVolume > 0 ? 'Operação Concluída' : 'SEM MOVIMENTAÇÕES NO DIA');

    let statusText = 'Sem Movimentação';
    let statusType: 'success' | 'warning' | 'danger' | 'neutral' | 'repasse' = 'neutral';

    if (totalVolume > 0) {
      if (isRecebimento) {
        statusText = `Recebido: ${formatNumberBR(totalVolume)} sc`;
        statusType = 'success';
      } else if (isRepasse) {
        statusText = `Retrabalho: ${formatNumberBR(totalVolume)} sc`;
        statusType = 'repasse';
      } else if (isRebeneficioProd) {
        if (targetRebenDiaria > 0 && totalVolume >= targetRebenDiaria) {
          statusText = `Meta Atingida (${formatNumberBR(targetRebenDiaria)} sc)`;
          statusType = 'success';
        } else if (targetRebenDiaria > 0) {
          statusText = `Abaixo da Meta (${formatNumberBR(totalVolume)}/${formatNumberBR(targetRebenDiaria)} sc)`;
          statusType = 'warning';
        } else {
          statusText = `Produzido: ${formatNumberBR(totalVolume)} sc`;
          statusType = 'success';
        }
      } else {
        statusText = `Atendido: ${formatNumberBR(totalVolume)} sc`;
        statusType = 'success';
      }
    }

    const metaDiaria = isRebeneficioProd ? targetRebenDiaria : undefined;
    const progressoMeta = isRebeneficioProd && metaDiaria && metaDiaria > 0
      ? Math.min(100, Math.round((totalVolume / metaDiaria) * 100))
      : undefined;
    const targetAtingida = isRebeneficioProd && metaDiaria ? totalVolume >= metaDiaria : undefined;

    return {
      key: cfg.key,
      title: cfg.title,
      category: cfg.category,
      themeColor: cfg.themeColor,
      totalVolume,
      totalWeightKg,
      horasProdDec,
      horasProdStr: hoursToTime(horasProdDec),
      horasSemProdDec,
      horasSemProdStr: hoursToTime(horasSemProdDec),
      tempoParadaMinutos: actTempoParadaMinutos,
      tempoParadaStr: formatStopDuration(actTempoParadaMinutos),
      paradasNaoPlanejadasMinutos: actParadasNaoPlanejadasMinutos,
      paradasNaoPlanejadasStr: formatStopDuration(actParadasNaoPlanejadasMinutos),
      paradas: actStops,
      motivosParadas: Array.from(actReasonsSet),
      ritmoConsolidado,
      colaboradoresTotal,
      apontamentosCount: matched.length,
      statusText,
      statusType,
      detalhes,
      metaDiaria,
      progressoMeta,
      targetAtingida,
      byShift,
      shiftBreakdown,
    };
  });

  // 6. Guias e Lotes Movimentados
  const guides: ConsolidatedGuideItem[] = activeEntries
    .filter(e => getCleanSacas(e) > 0 || (e.numGuia && e.numGuia !== '-' && e.numGuia !== 'N/A'))
    .map(e => {
      const vol = getCleanSacas(e);
      return {
        id: e.id,
        data: e.data,
        shiftName: normalizeShiftName(e.turno),
        atividade: e.atividade,
        setor: e.setor || ACTIVITY_SECTOR_MAP[e.atividade] || 'OPERACIONAL',
        numGuia: e.numGuia || 'LOTE-S/N',
        volume: vol,
        weightKg: vol * 60,
        tipoOperacao: isTerceiro(e) ? 'TERCEIRO' as const : 'PROPRIA' as const,
        clienteTerceiro: e.clienteTerceiro || (isTerceiro(e) ? 'Terceiro Geral' : undefined),
        horasProducao: e.horasProducao || '00:00',
        horasSemProducao: e.horasSemProducao || '00:00',
        motivoParada: e.motivoParada,
        detalhes: e.detalhes,
        numColab: e.numColab,
      };
    })
    .sort((a, b) => b.volume - a.volume);

  // 7. Prestação a Terceiros por Cliente
  const tercClientsMap = new Map<string, { cliente: string; dia: number; mes: number; ano: number; apontamentosDia: number }>();

  // Processa apontamentos do dia
  activeEntries.filter(e => isTerceiro(e)).forEach(e => {
    const rawCli = (e.clienteTerceiro || '').trim();
    const cliKey = rawCli.toUpperCase() || 'TERCEIRO NÃO ESPECIFICADO';
    const displayName = rawCli || 'Terceiro Não Especificado';
    const sc = getCleanSacas(e);
    const item = tercClientsMap.get(cliKey) || { cliente: displayName, dia: 0, mes: 0, ano: 0, apontamentosDia: 0 };
    item.dia += sc;
    item.apontamentosDia += 1;
    tercClientsMap.set(cliKey, item);
  });

  // Processa acumulados de mês e ano para terceiros
  monthEntries.filter(e => isTerceiro(e)).forEach(e => {
    const rawCli = (e.clienteTerceiro || '').trim();
    const cliKey = rawCli.toUpperCase() || 'TERCEIRO NÃO ESPECIFICADO';
    const displayName = rawCli || 'Terceiro Não Especificado';
    const sc = getCleanSacas(e);
    const item = tercClientsMap.get(cliKey) || { cliente: displayName, dia: 0, mes: 0, ano: 0, apontamentosDia: 0 };
    item.mes += sc;
    tercClientsMap.set(cliKey, item);
  });

  yearEntries.filter(e => isTerceiro(e)).forEach(e => {
    const rawCli = (e.clienteTerceiro || '').trim();
    const cliKey = rawCli.toUpperCase() || 'TERCEIRO NÃO ESPECIFICADO';
    const displayName = rawCli || 'Terceiro Não Especificado';
    const sc = getCleanSacas(e);
    const item = tercClientsMap.get(cliKey) || { cliente: displayName, dia: 0, mes: 0, ano: 0, apontamentosDia: 0 };
    item.ano += sc;
    tercClientsMap.set(cliKey, item);
  });

  const thirdPartyClients: ThirdPartyClientSummary[] = Array.from(tercClientsMap.values())
    .map(c => ({
      cliente: c.cliente,
      volumeDia: c.dia,
      volumeMes: c.mes,
      volumeAno: c.ano,
      shareDia: tercDia > 0 ? Number(((c.dia / tercDia) * 100).toFixed(1)) : 0,
      apontamentosDia: c.apontamentosDia,
    }))
    .sort((a, b) => (b.volumeDia !== a.volumeDia ? b.volumeDia - a.volumeDia : b.volumeMes - a.volumeMes));

  const thirdPartyDailyMovements = guides.filter(g => g.tipoOperacao === 'TERCEIRO');

  // 8. Rebenefício Específico
  const rebenProdAct = activities.find(a => a.key === 'REBENEFICIO_PRODUCAO');
  const rebenRepasseAct = activities.find(a => a.key === 'REBENEFICIO_REPASSE');
  const producaoLiquida = rebenProdAct?.totalVolume || 0;
  const repasse = rebenRepasseAct?.totalVolume || 0;
  const producaoBruta = producaoLiquida + repasse;
  const atingimentoPercent = targetRebenDiaria > 0 ? Math.round((producaoLiquida / targetRebenDiaria) * 100) : 0;
  const metaAtingida = producaoLiquida >= targetRebenDiaria;
  const taxaRetrabalhoPercent = producaoBruta > 0 ? Math.round((repasse / producaoBruta) * 100) : 0;

  // Análise Mensal do Rebenefício até a data de referência
  const daysInMonthMap = new Map<string, { producao: number; repasse: number }>();
  monthEntries.forEach(e => {
    const actUpper = (e.atividade || '').toUpperCase();
    if (actUpper.includes('REBENEFÍCIO (PRODUÇÃO)')) {
      const cur = daysInMonthMap.get(e.data) || { producao: 0, repasse: 0 };
      cur.producao += getCleanSacas(e);
      daysInMonthMap.set(e.data, cur);
    } else if (actUpper.includes('REBENEFÍCIO (REPASSE)')) {
      const cur = daysInMonthMap.get(e.data) || { producao: 0, repasse: 0 };
      cur.repasse += getCleanSacas(e);
      daysInMonthMap.set(e.data, cur);
    }
  });

  let acumuladoMes = 0;
  let repasseAcumuladoMes = 0;
  let diasComProducao = 0;
  let diasMetaAtingida = 0;
  let diasAbaixoMeta = 0;

  const monthlyDaysList: Array<{
    data: string;
    diaStr: string;
    producao: number;
    repasse: number;
    meta: number;
    atingiuMeta: boolean;
    temOperacao: boolean;
  }> = [];

  const refDayNum = parseInt(currentDate.slice(8, 10), 10) || 1;
  for (let d = 1; d <= refDayNum; d++) {
    const daStr = String(d).padStart(2, '0');
    const fullDate = `${currentMonth}-${daStr}`;
    const cur = daysInMonthMap.get(fullDate) || { producao: 0, repasse: 0 };
    if (cur.producao > 0 || cur.repasse > 0) {
      acumuladoMes += cur.producao;
      repasseAcumuladoMes += cur.repasse;
      diasComProducao += 1;
      if (cur.producao >= targetRebenDiaria) diasMetaAtingida += 1;
      else diasAbaixoMeta += 1;
    }
    monthlyDaysList.push({
      data: fullDate,
      diaStr: `${daStr}/${currentMonth.slice(5, 7)}`,
      producao: cur.producao,
      repasse: cur.repasse,
      meta: targetRebenDiaria,
      atingiuMeta: cur.producao >= targetRebenDiaria,
      temOperacao: cur.producao > 0 || cur.repasse > 0,
    });
  }

  const mediaDiariaMes = diasComProducao > 0 ? Math.round(acumuladoMes / diasComProducao) : 0;
  const resumoSemOperacao = diasComProducao === 0
    ? `Rebenefício sem produção registrada até ${formatDateBR(currentDate)}. Acumulado: 0 sc. Meta: ${formatNumberBR(targetRebenDiaria)} sc/dia.`
    : undefined;

  // 9. Ocorrências e Paradas Reais
  const stoppagesList: RealStoppageItem[] = [];
  activeEntries.forEach(e => {
    const sShiftName = normalizeShiftName(e.turno);
    const sSetor = e.setor || ACTIVITY_SECTOR_MAP[e.atividade] || 'OPERACIONAL';
    const sAtividade = e.atividade;

    if (e.paradas && Array.isArray(e.paradas) && e.paradas.length > 0) {
      e.paradas.forEach(p => {
        const dur = p.durationMinutes || calculateStopDurationMinutes(p.startTime, p.endTime);
        const tempoStr = formatStopDuration(dur);
        const tempoDec = dur / 60;
        stoppagesList.push({
          id: p.id || `stop-${Math.random()}`,
          shiftName: sShiftName,
          setor: sSetor,
          atividade: sAtividade,
          tempo: tempoStr,
          tempoDec,
          durationMinutes: dur,
          startTime: p.startTime,
          endTime: p.endTime,
          type: p.type,
          motivo: p.reason || 'Parada Operacional',
          isRealStoppage: true,
          tipo: 'PARADA_REAL',
        });
      });
    } else {
      const hSemDec = timeToHours(e.horasSemProducao || '00:00');
      const mot = (e.motivoParada || '').trim();
      const det = (e.detalhes || '').trim().toUpperCase();

      if (hSemDec > 0 || mot.length > 0) {
        const isSemMov = det.includes('SEM MOVIMENTAÇÕES NO DIA') || (getCleanSacas(e) === 0 && !mot);
        let tipo: 'PARADA_REAL' | 'SEM_PROGRAMACAO' | 'SEM_MOVIMENTACAO' = 'PARADA_REAL';
        let isRealStoppage = true;

        if (isSemMov) {
          tipo = 'SEM_MOVIMENTACAO';
          isRealStoppage = false;
        } else if (!mot && hSemDec > 0) {
          tipo = 'SEM_PROGRAMACAO';
          isRealStoppage = false;
        }

        const durMins = Math.round(hSemDec * 60);

        stoppagesList.push({
          id: e.id,
          shiftName: sShiftName,
          setor: sSetor,
          atividade: sAtividade,
          tempo: isRealStoppage ? formatStopDuration(durMins) : (e.horasSemProducao || '00:00'),
          tempoDec: hSemDec,
          durationMinutes: durMins,
          type: 'Não Planejada',
          motivo: mot || (tipo === 'SEM_MOVIMENTACAO' ? 'Sem Movimentação no Dia' : 'Tempo sem Programação'),
          isRealStoppage,
          tipo,
        });
      }
    }
  });

  const realStoppages = stoppagesList.filter(s => s.isRealStoppage);
  const unplannedStoppages = realStoppages.filter(s => s.type === 'Não Planejada' || !s.type);
  const plannedStoppages = realStoppages.filter(s => s.type === 'Planejada');
  const unprogrammed = stoppagesList.filter(s => !s.isRealStoppage);
  const totalTempoRealDec = realStoppages.reduce((acc, c) => acc + c.tempoDec, 0);
  const totalParadasMinutos = realStoppages.reduce((acc, c) => acc + (c.durationMinutes || Math.round(c.tempoDec * 60)), 0);
  const totalParadasNaoPlanejadasMinutos = unplannedStoppages.reduce((acc, c) => acc + (c.durationMinutes || Math.round(c.tempoDec * 60)), 0);

  // 10. Ranking Semanal (Domingo a Sábado da data de referência)
  const dateObj = parseDateSafe(currentDate);
  const dayOfWeek = dateObj.getDay();
  const sunday = new Date(dateObj);
  sunday.setDate(dateObj.getDate() - dayOfWeek);
  const saturday = new Date(sunday);
  saturday.setDate(sunday.getDate() + 6);

  const formatIsoSafe = (dt: Date) => {
    const yr = dt.getFullYear();
    const mo = String(dt.getMonth() + 1).padStart(2, '0');
    const da = String(dt.getDate()).padStart(2, '0');
    return `${yr}-${mo}-${da}`;
  };

  const sSun = formatIsoSafe(sunday);
  const sSat = formatIsoSafe(saturday);
  const formatShort = (dt: Date) => `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
  const semanaPeriodoStr = `${formatShort(sunday)} (Dom) a ${formatShort(saturday)} (Sáb)`;

  const weekEntries = entries.filter(e => e.data && e.data >= sSun && e.data <= sSat);
  const totalSemanaVol = weekEntries.reduce((acc, c) => acc + getCleanSacas(c), 0);

  const weeklyRanking = CANONICAL_ACTIVITIES_CONFIG.map(cfg => {
    const wMatched = weekEntries.filter(e => {
      const aUpper = (e.atividade || '').toUpperCase();
      if (cfg.key === 'REBENEFICIO_PRODUCAO' && aUpper.includes('REPASSE')) {
        return false;
      }
      return cfg.match.some(m => aUpper.includes(m.toUpperCase()));
    });
    const vol = wMatched.reduce((acc, c) => acc + getCleanSacas(c), 0);
    const share = totalSemanaVol > 0 ? Number(((vol / totalSemanaVol) * 100).toFixed(1)) : 0;
    return {
      name: cfg.title,
      volume: vol,
      weightKg: vol * 60,
      sharePercent: share,
    };
  })
    .filter(r => r.volume > 0)
    .sort((a, b) => b.volume - a.volume);

  // 11. Evolução Anual (12 Meses Capricórnio vs Terceiros)
  const mesesLabels = [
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

  const annualEvolution = mesesLabels.map(m => {
    const ym = `${currentYear}-${m.num}`;
    const mEntries = entries.filter(e => e.data && e.data.startsWith(ym));
    const cap = mEntries.filter(e => !isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
    const terc = mEntries.filter(e => isTerceiro(e)).reduce((acc, c) => acc + getCleanSacas(c), 0);
    return {
      monthNum: m.num,
      monthLabel: m.label,
      capricornio: cap,
      terceiros: terc,
      total: cap + terc,
    };
  });

  // 12. Balanço Geral de Horas e Colaboradores Únicos
  const horasProdutivasTotalDec = activities.reduce((acc, c) => acc + c.horasProdDec, 0);
  const horasSemProdTotalDec = activities.reduce((acc, c) => acc + c.horasSemProdDec, 0);

  // Colaboradores únicos presentes no dia
  const uniqueEmployees = new Set<string>();
  activeEntries.forEach(e => {
    if (e.colaboradoresAlocados && Array.isArray(e.colaboradoresAlocados)) {
      e.colaboradoresAlocados.forEach(col => {
        if (col && col.trim()) uniqueEmployees.add(col.trim().toUpperCase());
      });
    }
  });

  // Se não houver IDs nominativos individuais, usa a soma dos colaboradores máximos de cada turno
  const colaboradoresUnicosTotal = uniqueEmployees.size > 0
    ? uniqueEmployees.size
    : shifts.reduce((acc, s) => acc + s.colaboradoresCount, 0);

  const ritmoConsolidadoGeral = horasProdutivasTotalDec > 0 ? Math.round(totalDia / horasProdutivasTotalDec) : 0;

  const periodoStr = isPeriod
    ? `${formatDateBR(startDate)} a ${formatDateBR(endDate)}`
    : formatDateBR(currentDate);

  return {
    referenceDate: currentDate,
    isPeriod,
    startDate: isPeriod ? startDate : undefined,
    endDate: isPeriod ? endDate : undefined,
    periodoStr,
    selectedShiftFilter,
    availableShifts,
    totals: {
      volumeTotalDia: totalDia,
      volumeTotalKg: totalDia * 60,
      totalApontamentos: activeEntries.length,
      horasProdutivasTotalDec,
      horasProdutivasTotalStr: hoursToTime(horasProdutivasTotalDec),
      horasSemProdTotalDec,
      horasSemProdTotalStr: hoursToTime(horasSemProdTotalDec),
      colaboradoresUnicosTotal,
      ritmoConsolidadoGeral,
    },
    ownership: {
      capricornio: {
        dia: capDia,
        mes: capMes,
        ano: capAno,
        apontamentos: capApontamentos,
        shareDia: capShareDia,
        shareMes: capShareMes,
        shareAno: capShareAno,
      },
      terceiros: {
        dia: tercDia,
        mes: tercMes,
        ano: tercAno,
        apontamentos: tercApontamentos,
        shareDia: tercShareDia,
        shareMes: tercShareMes,
        shareAno: tercShareAno,
      },
      total: {
        dia: totalDia,
        mes: totalMes,
        ano: totalAno,
        apontamentos: activeEntries.length,
      },
      isBalanced,
      divergenceSacas,
    },
    shifts,
    activities,
    guides,
    thirdParties: {
      clients: thirdPartyClients,
      dailyMovements: thirdPartyDailyMovements,
      totalDia: tercDia,
      totalMes: tercMes,
      totalAno: tercAno,
    },
    rebeneficio: {
      producaoLiquida,
      repasse,
      producaoBruta,
      metaDiaria: targetRebenDiaria,
      atingimentoPercent,
      metaAtingida,
      taxaRetrabalhoPercent,
      mediaDiariaMes,
      acumuladoMes,
      diasComProducao,
      diasMetaAtingida,
      diasAbaixoMeta,
      repasseAcumuladoMes,
      monthlyDays: monthlyDaysList,
      resumoSemOperacao,
    },
    stoppages: {
      all: stoppagesList,
      realStoppages,
      unplannedStoppages,
      plannedStoppages,
      unprogrammed,
      totalTempoRealStr: hoursToTime(totalTempoRealDec),
      totalTempoRealDec,
      totalParadasMinutos,
      totalParadasStr: formatStopDuration(totalParadasMinutos),
      totalParadasNaoPlanejadasMinutos,
      totalParadasNaoPlanejadasStr: formatStopDuration(totalParadasNaoPlanejadasMinutos),
    },
    weeklyRanking,
    semanaPeriodoStr,
    annualEvolution,
  };
}

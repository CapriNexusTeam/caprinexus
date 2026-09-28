import { ProductionEntry, WarehouseActivity, WarehouseSector } from '../types';
import { ALL_ACTIVITIES, ACTIVITY_SECTOR_MAP, timeToHours, hoursToTime, parseFormattedSacas } from './warehouseData';

// Standard stoppage reason categories
export const STOPPAGE_REASONS = [
  'Manutenção Mecânica / Preventiva',
  'Falta de Café / Moega Vazia',
  'Troca de Peneira / Regulagem',
  'Falta de Energia Elétrica',
  'Limpeza e Higienização Operacional',
  'Aguardando Caminhão / Veículo',
  'Troca de Lote / Amostragem',
  'Falta de Mão de Obra',
  'Intervalo / Treinamento de Equipe',
  'Outros',
] as const;

export type StoppageReason = typeof STOPPAGE_REASONS[number];

// Locked dates management (Homologação e Fechamento de Diário)
const LOCKED_DATES_KEY = 'talos_warehouse_locked_dates';

export const getLockedDates = (): string[] => {
  try {
    const raw = localStorage.getItem(LOCKED_DATES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const isDateLocked = (dateStr: string): boolean => {
  if (!dateStr) return false;
  const locked = getLockedDates();
  return locked.includes(dateStr);
};

export const setDateLock = (dateStr: string, locked: boolean): void => {
  if (!dateStr) return;
  try {
    const current = getLockedDates();
    let updated: string[];
    if (locked) {
      updated = Array.from(new Set([...current, dateStr]));
    } else {
      updated = current.filter(d => d !== dateStr);
    }
    localStorage.setItem(LOCKED_DATES_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error('Failed to update locked date:', e);
  }
};

// Export to CSV/Excel tab-delimited file with UTF-8 BOM
export const exportProductionEntriesCSV = (
  entries: ProductionEntry[],
  filename: string = 'boletim_producao_armazem'
): void => {
  if (!entries || entries.length === 0) return;

  const headers = [
    'Data',
    'Turno',
    'Setor',
    'Atividade',
    'Qtdd Sacas',
    'Nº Guia/Lote',
    'Horas C/Prod',
    'Horas S/Prod',
    'Motivo Parada',
    'Nº Colaboradores',
    'Sacas / Hora',
    'Taxa Utilização (%)',
    'Rendimento (%)',
    'Quebra (%)',
    'Clientes / Observações / Justificativas',
    'Registrado Em',
    'Atualizado Em',
    'Usuário/Auditor',
  ];

  const rows = entries.map(entry => {
    const rendPct = entry.rendimentoInfo?.percentualRendimento !== undefined 
      ? `${entry.rendimentoInfo.percentualRendimento.toFixed(1)}%` 
      : '-';
    const quebraPct = entry.rendimentoInfo?.percentualQuebra !== undefined 
      ? `${entry.rendimentoInfo.percentualQuebra.toFixed(1)}%` 
      : '-';

    return [
      `"${entry.data.split('-').reverse().join('/')}"`,
      `"${entry.turno || '1º'}"`,
      `"${entry.setor || ACTIVITY_SECTOR_MAP[entry.atividade] || ''}"`,
      `"${entry.atividade}"`,
      entry.qtddSacas || 0,
      `"${(entry.numGuia || '-').replace(/"/g, '""')}"`,
      `"${entry.horasProducao || '00:00'}"`,
      `"${entry.horasSemProducao || '00:00'}"`,
      `"${(entry.motivoParada || '-').replace(/"/g, '""')}"`,
      entry.numColab || 0,
      entry.sacasPorHora || 0,
      `${entry.taxaUtilizacao || 0}%`,
      `"${rendPct}"`,
      `"${quebraPct}"`,
      `"${(entry.detalhes || '-').replace(/"/g, '""')}"`,
      `"${entry.createdAt ? new Date(entry.createdAt).toLocaleString('pt-BR') : '-'}"`,
      `"${entry.updatedAt ? new Date(entry.updatedAt).toLocaleString('pt-BR') : '-'}"`,
      `"${entry.updatedBy || 'Operador Armazém'}"`,
    ].join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// Traceability by Guide / Lot
export interface GuideTraceabilitySummary {
  guideNumber: string;
  totalSacas: number;
  entryCount: number;
  totalMatches: number;
  sectors: WarehouseSector[];
  activities: WarehouseActivity[];
  dates: string[];
  totalHorasProd: string;
  entries: ProductionEntry[];
}

export const getGuideTraceability = (
  entries: ProductionEntry[],
  guideQuery: string
): GuideTraceabilitySummary | null => {
  if (!guideQuery || guideQuery.trim().length < 2) return null;
  const q = guideQuery.trim().toUpperCase();

  const matched = entries.filter(e => {
    if (!e.numGuia) return false;
    return e.numGuia.toUpperCase().includes(q);
  });

  if (matched.length === 0) return null;

  const totalSacas = matched.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  const totalH = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
  const sectors = Array.from(new Set(matched.map(e => e.setor || ACTIVITY_SECTOR_MAP[e.atividade]))).filter(Boolean);
  const activities = Array.from(new Set(matched.map(e => e.atividade)));
  const dates = Array.from(new Set(matched.map(e => e.data))).sort();

  return {
    guideNumber: q,
    totalSacas,
    entryCount: matched.length,
    totalMatches: matched.length,
    sectors,
    activities,
    dates,
    totalHorasProd: hoursToTime(totalH),
    entries: matched,
  };
};

// Check completion status for the 8 official warehouse activities on a given date
export interface ActivityCompletionStatus {
  activity: WarehouseActivity;
  sector: WarehouseSector;
  isCompleted: boolean;
  entry?: ProductionEntry;
  totalSacas?: number;
  totalHoras?: string;
  count?: number;
}

export const getActivityCompletionChecklist = (
  entries: ProductionEntry[],
  dateStr: string
): {
  checklist: ActivityCompletionStatus[];
  completedCount: number;
  totalCount: number;
  percent: number;
} => {
  const dayEntries = entries.filter(e => e.data === dateStr);

  const checklist: ActivityCompletionStatus[] = ALL_ACTIVITIES.map(activity => {
    const matching = dayEntries.filter(e => e.atividade === activity);
    const isCompleted = matching.length > 0;
    
    if (!isCompleted) {
      return {
        activity,
        sector: ACTIVITY_SECTOR_MAP[activity],
        isCompleted: false,
        entry: undefined,
        totalSacas: 0,
        totalHoras: '00:00',
        count: 0
      };
    }

    const totalSacas = matching.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
    const totalH = matching.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
    const first = matching[0];

    const aggregatedEntry: ProductionEntry = {
      ...first,
      qtddSacas: totalSacas,
      horasProducao: hoursToTime(totalH)
    };

    return {
      activity,
      sector: ACTIVITY_SECTOR_MAP[activity],
      isCompleted: true,
      entry: aggregatedEntry,
      totalSacas,
      totalHoras: hoursToTime(totalH),
      count: matching.length
    };
  });

  const completedCount = checklist.filter(c => c.isCompleted).length;
  const totalCount = ALL_ACTIVITIES.length;
  const percent = Math.round((completedCount / totalCount) * 100);

  return {
    checklist,
    completedCount,
    totalCount,
    percent,
  };
};

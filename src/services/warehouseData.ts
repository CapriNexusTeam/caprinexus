import { ProductionEntry, EnergyConsumption, GasConsumption, NonConformance, MaintenanceStat, MaintenanceCategoryType, WarehouseActivity, WarehouseSector } from '../types';

export const ACTIVITY_SECTOR_MAP: Record<WarehouseActivity, WarehouseSector> = {
  'RECEBIMENTO': 'RECEBIMENTO',
  'REBENEFÍCIO (PRODUÇÃO)': 'REBENEFÍCIO',
  'REBENEFÍCIO (REPASSE)': 'REBENEFÍCIO',
  'EMBALAGEM (STICKERS / VDP)': 'EMBALAGEM',
  'EXPEDIÇÃO (PILHA SIMPLES)': 'EXPEDIÇÃO',
  'EXPEDIÇÃO (ENSAQUE)': 'EXPEDIÇÃO',
  'EXPEDIÇÃO (EMBARQUE)': 'EXPEDIÇÃO',
  'EMBALAGEM (COLETA / VÁCUO)': 'EMBALAGEM',
  // Chaves legadas mantidas para retrocompatibilidade
  'EXPEDIÇÃO': 'EXPEDIÇÃO',
  'PILHA SIMPLES': 'EXPEDIÇÃO',
  'EXPEDIÇÃO DO PACKING': 'EXPEDIÇÃO',
  'EXPEDIÇÃO DO BOX': 'EXPEDIÇÃO',
  'TICKER BPP': 'EMBALAGEM',
  'APLICAÇÃO DE VDP': 'EMBALAGEM',
  'APLICAÇÃO DE STICKERS': 'EMBALAGEM',
  'COLETA': 'EMBALAGEM',
  'VÁCUO': 'EMBALAGEM',
  'PILHA SIMPLES (LIGA)': 'EXPEDIÇÃO',
  'ENSAQUE': 'EXPEDIÇÃO',
  'EMBARQUE': 'EXPEDIÇÃO',
};

export const ALL_ACTIVITIES: WarehouseActivity[] = [
  'RECEBIMENTO',
  'REBENEFÍCIO (PRODUÇÃO)',
  'REBENEFÍCIO (REPASSE)',
  'EMBALAGEM (STICKERS / VDP)',
  'EXPEDIÇÃO (PILHA SIMPLES)',
  'EXPEDIÇÃO (ENSAQUE)',
  'EXPEDIÇÃO (EMBARQUE)',
  'EMBALAGEM (COLETA / VÁCUO)',
];

// Helper: Convert "HH:MM" to decimal hours
export function timeToHours(timeStr: string): number {
  if (!timeStr) return 0;
  const parts = timeStr.split(':').map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return 0;
  return parts[0] + parts[1] / 60;
}

// Helper: Convert decimal hours to "HH:MM"
export function hoursToTime(hours: number): string {
  if (isNaN(hours) || hours <= 0) return '00:00';
  let h = Math.floor(hours);
  let m = Math.round((hours - h) * 60);
  if (m >= 60) {
    h += 1;
    m = 0;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Helper: Parse string formatted sacas to number
export function parseFormattedSacas(str: string): number {
  if (!str) return 0;
  const clean = str.replace(/\./g, '').replace(/,/g, '.').replace(/[^\d.]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : Math.round(num);
}

// Helper: Calculate duration between start and end (HH:MM - HH:MM)
export function calculateDuration(start: string, end: string): string {
  const startH = timeToHours(start);
  const endH = timeToHours(end);
  if (endH < startH) {
    // Cross midnight
    const diff = (24 - startH) + endH;
    return hoursToTime(diff);
  }
  return hoursToTime(Math.max(0, endH - startH));
}

/**
 * Calcula a duração de uma parada em minutos entre startTime e endTime (HH:mm)
 * Trata passagem pela meia-noite (ex: 23:30 até 00:15 = 45 min)
 */
export function calculateStopDurationMinutes(start: string, end: string): number {
  if (!start || !end) return 0;
  const startParts = start.split(':').map(Number);
  const endParts = end.split(':').map(Number);
  if (startParts.length < 2 || endParts.length < 2 || isNaN(startParts[0]) || isNaN(startParts[1]) || isNaN(endParts[0]) || isNaN(endParts[1])) return 0;
  
  const startMins = startParts[0] * 60 + startParts[1];
  const endMins = endParts[0] * 60 + endParts[1];
  
  if (endMins < startMins) {
    // Cruzou a meia-noite
    return (24 * 60 - startMins) + endMins;
  }
  return endMins - startMins;
}

/**
 * Formata minutos em formato amigável operacional
 * Ex: 32 -> "32 min"
 * Ex: 75 -> "1h 15min"
 * Ex: 125 -> "2h 05min"
 */
export function formatStopDuration(minutes: number): string {
  if (!minutes || minutes <= 0 || isNaN(minutes)) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}min`;
}

/**
 * Converte minutos para string HH:mm
 */
export function stopMinutesToHHMM(minutes: number): string {
  if (!minutes || minutes <= 0 || isNaN(minutes)) return '00:00';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// LocalStorage Keys
const STORAGE_KEY_PROD = 'talos_warehouse_entries_v3';
const STORAGE_KEY_ENERGY = 'talos_warehouse_energy_v3';
const STORAGE_KEY_GAS = 'talos_warehouse_gas_v3';
const STORAGE_KEY_NC = 'talos_warehouse_nc_v3';
const STORAGE_KEY_REBENEFICIO_TARGET = 'talos_warehouse_rebeneficio_target_v3';
const STORAGE_KEY_SHIFT_PRESETS = 'talos_warehouse_shift_presets_v3';

// Shift Preset (Turnos e Escalas Operacionais) Interface
export interface ShiftPreset {
  id: string;
  name: string;
  badge: string;
  entrada: string;
  intervalo: string;
  saida: string;
  description: string;
  diasSemana?: string[];
  isCustom?: boolean;
}

export const DEFAULT_SHIFT_PRESETS: ShiftPreset[] = [
  {
    id: 'seg_qui',
    name: 'Segunda a Quinta',
    badge: '07:30 às 17:30',
    entrada: '07:30',
    intervalo: '01:08',
    saida: '17:30',
    description: 'Almoço: 01:08 (Líq. 08:52)',
    diasSemana: ['SEG', 'TER', 'QUA', 'QUI'],
    isCustom: false,
  },
  {
    id: 'sexta',
    name: 'Sexta-feira',
    badge: '07:30 às 17:00',
    entrada: '07:30',
    intervalo: '01:00',
    saida: '17:00',
    description: 'Almoço: 01:00 (Líq. 08:30)',
    diasSemana: ['SEX'],
    isCustom: false,
  },
  {
    id: 'turma_05',
    name: 'Turma 05:00',
    badge: '05:00 às 14:48',
    entrada: '05:00',
    intervalo: '01:00',
    saida: '14:48',
    description: 'Almoço: 01:00 (Líq. 08:48)',
    diasSemana: ['SEG', 'TER', 'QUA', 'QUI', 'SEX'],
    isCustom: false,
  },
];

export function loadShiftPresets(): ShiftPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SHIFT_PRESETS);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load shift presets from localStorage:', e);
  }
  return DEFAULT_SHIFT_PRESETS;
}

export function saveShiftPresets(presets: ShiftPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SHIFT_PRESETS, JSON.stringify(presets));
  } catch (e) {
    console.error('Failed to save shift presets to localStorage:', e);
  }
}

// Rebenefício Target Configuration Interface
export interface RebeneficioTargetConfig {
  horaInicio: string;        // ex: "07:30"
  horaFim: string;           // ex: "20:00"
  horaIntervalo: string;     // ex: "00:00" ou "01:00"
  horasDisponiveis: string;  // ex: "12:30"
  metaPorHora: number;       // ex: 64
  metaDiaria: number;        // ex: 800
}

export const DEFAULT_REBENEFICIO_TARGET: RebeneficioTargetConfig = {
  horaInicio: '07:30',
  horaFim: '20:00',
  horaIntervalo: '00:00',
  horasDisponiveis: '12:30',
  metaPorHora: 64,
  metaDiaria: 800,
};

// Sector Target Configuration Interface (Metas por Setor / Atividade)
export interface SectorTargetConfig {
  setor: string;
  atividade: string;
  horaInicio: string;
  horaFim: string;
  horaIntervalo: string;
  metaPorHora: number;
  metaDiaria: number;
}

export const DEFAULT_SECTOR_TARGETS: Record<string, SectorTargetConfig> = {
  'RECEBIMENTO': {
    setor: 'RECEBIMENTO',
    atividade: 'RECEBIMENTO',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 0,
    metaDiaria: 0,
  },
  'REBENEFÍCIO (PRODUÇÃO)': {
    setor: 'REBENEFÍCIO',
    atividade: 'REBENEFÍCIO (PRODUÇÃO)',
    horaInicio: '07:30',
    horaFim: '20:00',
    horaIntervalo: '00:00',
    metaPorHora: 64,
    metaDiaria: 800,
  },
  'REBENEFÍCIO (REPASSE)': {
    setor: 'REBENEFÍCIO',
    atividade: 'REBENEFÍCIO (REPASSE)',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 0,
    metaDiaria: 0,
  },
  'EXPEDIÇÃO': {
    setor: 'EXPEDIÇÃO',
    atividade: 'EXPEDIÇÃO',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 100,
    metaDiaria: 800,
  },
  'PILHA SIMPLES': {
    setor: 'EXPEDIÇÃO',
    atividade: 'PILHA SIMPLES',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 100,
    metaDiaria: 800,
  },
  'EXPEDIÇÃO DO PACKING': {
    setor: 'EXPEDIÇÃO',
    atividade: 'EXPEDIÇÃO DO PACKING',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 80,
    metaDiaria: 600,
  },
  'EXPEDIÇÃO DO BOX': {
    setor: 'EXPEDIÇÃO',
    atividade: 'EXPEDIÇÃO DO BOX',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 120,
    metaDiaria: 1000,
  },
  'TICKER BPP': {
    setor: 'EMBALAGEM',
    atividade: 'TICKER BPP',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 0,
    metaDiaria: 0,
  },
  'COLETA': {
    setor: 'EMBALAGEM',
    atividade: 'COLETA',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 40,
    metaDiaria: 350,
  },
  'VÁCUO': {
    setor: 'EMBALAGEM',
    atividade: 'VÁCUO',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 40,
    metaDiaria: 350,
  },
  'PILHA SIMPLES (LIGA)': {
    setor: 'EXPEDIÇÃO',
    atividade: 'PILHA SIMPLES (LIGA)',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 100,
    metaDiaria: 800,
  },
  'ENSAQUE': {
    setor: 'EXPEDIÇÃO',
    atividade: 'ENSAQUE',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 80,
    metaDiaria: 600,
  },
  'EMBARQUE': {
    setor: 'EXPEDIÇÃO',
    atividade: 'EMBARQUE',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 120,
    metaDiaria: 1000,
  },
  'APLICAÇÃO DE VDP': {
    setor: 'EMBALAGEM',
    atividade: 'APLICAÇÃO DE VDP',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 0,
    metaDiaria: 0,
  },
  'APLICAÇÃO DE STICKERS': {
    setor: 'EMBALAGEM',
    atividade: 'APLICAÇÃO DE STICKERS',
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 0,
    metaDiaria: 0,
  },
};

const STORAGE_KEY_SECTOR_TARGETS = 'talos_warehouse_sector_targets_v3';

export function loadSectorTargets(): Record<string, SectorTargetConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SECTOR_TARGETS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        return { ...DEFAULT_SECTOR_TARGETS, ...parsed };
      }
    }
  } catch (e) {
    console.error('Failed to load sector targets:', e);
  }
  return DEFAULT_SECTOR_TARGETS;
}

export function saveSectorTargets(targets: Record<string, SectorTargetConfig>): void {
  try {
    localStorage.setItem(STORAGE_KEY_SECTOR_TARGETS, JSON.stringify(targets));
  } catch (e) {
    console.error('Failed to save sector targets:', e);
  }
}

export function getSectorTarget(activityName: string): SectorTargetConfig {
  const targets = loadSectorTargets();
  const upper = (activityName || '').toUpperCase();
  
  for (const [key, cfg] of Object.entries(targets)) {
    if (upper.includes(key.toUpperCase()) || key.toUpperCase().includes(upper)) {
      return cfg;
    }
  }

  // Fallback defaults if not matched
  return {
    setor: 'GERAL',
    atividade: activityName,
    horaInicio: '07:30',
    horaFim: '17:30',
    horaIntervalo: '01:00',
    metaPorHora: 60,
    metaDiaria: 500,
  };
}

export function loadRebeneficioTarget(): RebeneficioTargetConfig {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_REBENEFICIO_TARGET);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.metaDiaria === 'number') {
          return {
            horaInicio: parsed.horaInicio || '07:30',
            horaFim: parsed.horaFim || '20:00',
            horaIntervalo: parsed.horaIntervalo || '00:00',
            horasDisponiveis: parsed.horasDisponiveis || '12:30',
            metaPorHora: parsed.metaPorHora || 64,
            metaDiaria: parsed.metaDiaria || 800,
          };
        }
      }
    }
  } catch (e) {
    console.error('Failed to load Rebenefício target from localStorage:', e);
  }
  return DEFAULT_REBENEFICIO_TARGET;
}

export function saveRebeneficioTarget(target: RebeneficioTargetConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_REBENEFICIO_TARGET, JSON.stringify(target));
    }
  } catch (e) {
    console.error('Failed to save Rebenefício target to localStorage:', e);
  }
}

// Array oficial para produção (sem dados simulados)
export const INITIAL_PRODUCTION_ENTRIES: ProductionEntry[] = [];

// Higienização e padronização inteligente de operações (Capricornio Coffees vs Terceiros) e números inteiros
export function sanitizeProductionEntry(entry: ProductionEntry): ProductionEntry {
  if (!entry || typeof entry !== 'object') return entry;
  const clientUpper = String(entry.clienteTerceiro || '').trim().toUpperCase();
  const detalhesUpper = String(entry.detalhes || '').trim().toUpperCase();

  // Sanitização estrita de quantidade de sacas para número inteiro limpo
  let sacas = Number(entry.qtddSacas);
  if (isNaN(sacas) || sacas < 0) {
    sacas = 0;
  } else if (sacas > 1000000) {
    // Proteção contra corrupção por concatenação de decimais em float (ex: 2819000000000306 -> 2819)
    const s = String(sacas);
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    sacas = match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  } else {
    sacas = Math.round(sacas);
  }

  // Sanitização de numColab
  let colab = Number(entry.numColab);
  if (isNaN(colab) || colab < 0) colab = 0;
  if (colab > 500) colab = Math.min(50, parseInt(String(colab).slice(0, 2), 10) || 0);

  // Preserva detalhes e observações preenchidos
  const cleanDetalhes = entry.detalhes || '';
  const detUpper = cleanDetalhes.toUpperCase();

  // Se a linha indicar ausência de movimentação ou parada geral, assegura que colaboradores seja 0
  if (
    detUpper.includes('SEM MOVIMENTA') || 
    detUpper.includes('SEM MOVIMENTO') || 
    detUpper.includes('PARADA GERAL') ||
    (sacas === 0 && (!entry.horasProducao || entry.horasProducao === '00:00' || entry.horasProducao === '--:--') && detUpper.includes('SEM'))
  ) {
    colab = 0;
  }

  // Se o cliente foi registrado como "Capricornio", "Capricornio Coffees", "Ecom", "Própria", etc.,
  // é uma operação interna própria da empresa, NUNCA terceiro!
  const isCapricornio = 
    clientUpper.includes('CAPRICORN') || 
    clientUpper.includes('ECOM') || 
    clientUpper.includes('PROPRIA') ||
    (!clientUpper && entry.tipoOperacao === 'PROPRIA');

  if (isCapricornio) {
    return {
      ...entry,
      qtddSacas: sacas,
      numColab: colab,
      detalhes: cleanDetalhes,
      tipoOperacao: 'PROPRIA',
      clienteTerceiro: '',
    };
  }

  // Se tipoOperacao não foi informado, infere conforme clienteTerceiro
  if (!entry.tipoOperacao) {
    if (clientUpper && clientUpper !== 'N/A' && clientUpper !== '-') {
      return {
        ...entry,
        qtddSacas: sacas,
        numColab: colab,
        detalhes: cleanDetalhes,
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: clientUpper,
      };
    }
    return {
      ...entry,
      qtddSacas: sacas,
      numColab: colab,
      detalhes: cleanDetalhes,
      tipoOperacao: 'PROPRIA',
      clienteTerceiro: '',
    };
  }

  // Se for TERCEIRO, garante cliente formatado
  if (entry.tipoOperacao === 'TERCEIRO') {
    return {
      ...entry,
      qtddSacas: sacas,
      numColab: colab,
      detalhes: cleanDetalhes,
      clienteTerceiro: clientUpper || 'TERCEIRO',
    };
  }

  return {
    ...entry,
    qtddSacas: sacas,
    numColab: colab,
    detalhes: cleanDetalhes,
  };
}

export function sanitizeProductionEntries(entries: ProductionEntry[]): ProductionEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.map(sanitizeProductionEntry);
}

export function loadStoredProductionEntries(): ProductionEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROD);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Higienização: remover registros mock antigos com prefixo prod-202608 e sanitizar Capricornio vs Terceiros
        const sanitized = parsed
          .filter(item => {
            if (!item || typeof item !== 'object') return false;
            const id = String(item.id || '');
            if (id.startsWith('prod-202608')) return false;
            return true;
          })
          .map(sanitizeProductionEntry);
        return sanitized;
      }
    }
  } catch (e) {
    console.error('Failed to load production entries from localStorage:', e);
  }
  return [];
}

export function saveStoredProductionEntries(entries: ProductionEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_PROD, JSON.stringify(entries));
  } catch (e) {
    console.error('Failed to save production entries to localStorage:', e);
  }
}

// ==========================================
// Quick Backup (Backup Rápido Local em JSON)
// ==========================================

export const STORAGE_KEY_BACKUP_LATEST = 'talos_warehouse_backup_latest_v3';
export const STORAGE_KEY_BACKUP_HISTORY = 'talos_warehouse_backup_history_v3';

export interface WarehouseQuickBackupSnapshot {
  id: string;
  timestamp: string;
  dataSelecionada: string;
  totalRegistrosDia: number;
  volumeTotalDia: number;
  registrosDia: ProductionEntry[];
  totalRegistrosGeral: number;
  todosRegistros: ProductionEntry[];
  metas: {
    rebeneficio: RebeneficioTargetConfig;
    setores: Record<string, SectorTargetConfig>;
  };
  origem: string;
  versao: string;
}

/**
 * Salva uma cópia local (JSON) dos registros no localStorage do navegador
 * prevenindo perda de dados em caso de instabilidade ou desconexão do servidor.
 */
export function saveLocalQuickBackup(
  selectedDate: string,
  allEntries: ProductionEntry[]
): WarehouseQuickBackupSnapshot {
  const dayEntries = allEntries.filter(e => e.data === selectedDate);
  const totalVolume = dayEntries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  
  const rebeneficioMeta = loadRebeneficioTarget();
  const sectorMetas = loadSectorTargets();

  const now = new Date();
  const snapshot: WarehouseQuickBackupSnapshot = {
    id: `backup-${selectedDate}-${now.getTime()}`,
    timestamp: now.toISOString(),
    dataSelecionada: selectedDate,
    totalRegistrosDia: dayEntries.length,
    volumeTotalDia: totalVolume,
    registrosDia: dayEntries,
    totalRegistrosGeral: allEntries.length,
    todosRegistros: allEntries,
    metas: {
      rebeneficio: rebeneficioMeta,
      setores: sectorMetas,
    },
    origem: 'Armazém de Café - Painel de Controle Operacional',
    versao: '2.0',
  };

  try {
    // 1. Salva o snapshot mais recente
    localStorage.setItem(STORAGE_KEY_BACKUP_LATEST, JSON.stringify(snapshot));
    localStorage.setItem(`talos_warehouse_backup_${selectedDate}`, JSON.stringify(snapshot));
    
    // 2. Garante persistência dos registros no storage principal
    saveStoredProductionEntries(allEntries);

    // 3. Atualiza o histórico de backups locais (mantém últimos 10)
    const historyRaw = localStorage.getItem(STORAGE_KEY_BACKUP_HISTORY);
    let history: WarehouseQuickBackupSnapshot[] = [];
    if (historyRaw) {
      try {
        history = JSON.parse(historyRaw);
      } catch {
        history = [];
      }
    }
    // Remove duplicados da mesma data/id e adiciona no início
    history = [snapshot, ...history.filter(h => h.id !== snapshot.id)].slice(0, 10);
    localStorage.setItem(STORAGE_KEY_HISTORY_SAFE(STORAGE_KEY_BACKUP_HISTORY), JSON.stringify(history));
  } catch (e) {
    console.error('Erro ao gravar backup rápido no localStorage:', e);
  }

  return snapshot;
}

function STORAGE_KEY_HISTORY_SAFE(key: string) {
  return key;
}

/**
 * Dispara o download de um arquivo JSON formatado com os dados do backup
 */
export function downloadQuickBackupFile(snapshot: WarehouseQuickBackupSnapshot): void {
  try {
    const jsonStr = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const cleanDate = snapshot.dataSelecionada.replace(/-/g, '');
    const timeFormatted = new Date(snapshot.timestamp)
      .toTimeString()
      .split(' ')[0]
      .replace(/:/g, '');
    a.href = url;
    a.download = `backup_producao_${cleanDate}_${timeFormatted}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (e) {
    console.error('Erro ao gerar arquivo de download do backup:', e);
  }
}

/**
 * Obtém os backups locais salvos no navegador
 */
export function getLocalBackupHistory(): WarehouseQuickBackupSnapshot[] {
  try {
    const historyRaw = localStorage.getItem(STORAGE_KEY_BACKUP_HISTORY);
    if (historyRaw) {
      const parsed = JSON.parse(historyRaw);
      if (Array.isArray(parsed)) return parsed;
    }
    const latestRaw = localStorage.getItem(STORAGE_KEY_BACKUP_LATEST);
    if (latestRaw) {
      const parsed = JSON.parse(latestRaw);
      if (parsed && parsed.id) return [parsed];
    }
  } catch (e) {
    console.error('Erro ao carregar histórico de backups locais:', e);
  }
  return [];
}

// Rebenefício Daily Tracking structure
export interface RebeneficioDaily {
  dia: string; // "DD/MM/YYYY"
  dataIso: string; // "YYYY-MM-DD"
  producao: number;
  repasse: number;
  metaDiaria: number;
}

// Helper to parse dates safely from YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY or any string
export function parseDateSafe(dateStr?: string): Date {
  if (!dateStr || typeof dateStr !== 'string') {
    return new Date();
  }
  const clean = dateStr.trim();
  if (clean.includes('-')) {
    const parts = clean.split('-');
    if (parts.length >= 3) {
      if (parts[0].length === 4) {
        // YYYY-MM-DD
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return new Date(y, m, d, 12, 0, 0);
        }
      } else if (parts[2].length === 4) {
        // DD-MM-YYYY
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return new Date(y, m, d, 12, 0, 0);
        }
      }
    }
  } else if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts.length >= 3) {
      if (parts[2].length === 4) {
        // DD/MM/YYYY
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return new Date(y, m, d, 12, 0, 0);
        }
      } else if (parts[0].length === 4) {
        // YYYY/MM/DD
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
          return new Date(y, m, d, 12, 0, 0);
        }
      }
    }
  }
  const parsed = new Date(clean);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

// Dynamic weekly matrix generator calculated directly from real entries
export function getWeeklyMatrixFromEntries(entries: ProductionEntry[], referenceDateStr: string) {
  // Parse reference date or use today safely
  const refDate = parseDateSafe(referenceDateStr);
  const dayOfWeek = refDate.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  
  // Calculate Sunday of this week (Sunday is offset 0)
  const diffToSunday = dayOfWeek;
  const sunday = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() - diffToSunday, 12, 0, 0);

  const weekDays = [
    { label: 'Dom', offset: 0 },
    { label: 'Seg', offset: 1 },
    { label: 'Ter', offset: 2 },
    { label: 'Qua', offset: 3 },
    { label: 'Qui', offset: 4 },
    { label: 'Sex', offset: 5 },
    { label: 'Sab', offset: 6 },
  ].map(item => {
    const d = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + item.offset, 12, 0, 0);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${day}`;
    return {
      label: item.label,
      dateIso: iso,
      dateFormatted: `${day}/${m}/${y}`,
    };
  });

  const sectors = [
    { key: 'RECEBIMENTO', label: 'RECEBIMENTO', match: ['RECEBIMENTO'] },
    { key: 'REBENEFÍCIO (PRODUÇÃO)', label: 'REBENEFÍCIO (PRODUÇÃO)', match: ['REBENEFÍCIO (PRODUÇÃO)'] },
    { key: 'REBENEFÍCIO (REPASSE)', label: 'REBENEFÍCIO (REPASSE)', match: ['REBENEFÍCIO (REPASSE)'] },
    { key: 'EMBALAGEM (STICKERS/VDP)', label: 'EMBALAGEM (STICKERS/VDP)', match: ['APLICAÇÃO DE VDP', 'APLICAÇÃO DE STICKERS', 'STICKERS', 'VDP', 'TICKER BPP'] },
    { key: 'EXPEDIÇÃO (PILHA SIMPLES)', label: 'EXPEDIÇÃO (PILHA SIMPLES)', match: ['PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'] },
    { key: 'EXPEDIÇÃO (ENSAQUE)', label: 'EXPEDIÇÃO (ENSAQUE)', match: ['ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'] },
    { key: 'EXPEDIÇÃO (EMBARQUE)', label: 'EXPEDIÇÃO (EMBARQUE)', match: ['EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'] },
    { key: 'EMBALAGEM (COLETA/VÁCUO)', label: 'EMBALAGEM (COLETA/VÁCUO)', match: ['COLETA', 'VÁCUO'] },
  ];

  const rows = sectors.map(sec => {
    const dayValues: Record<string, number> = {};
    let total = 0;

    weekDays.forEach((wd, idx) => {
      const dayMatches = entries.filter(e => 
        e.data === wd.dateIso && sec.match.some(m => e.atividade.toUpperCase().includes(m.toUpperCase()))
      );
      const val = dayMatches.reduce((acc, curr) => acc + curr.qtddSacas, 0);
      dayValues[`dia_${idx}`] = val;
      total += val;
    });

    return {
      setor: sec.label,
      dom: dayValues['dia_0'] || 0,
      seg: dayValues['dia_1'] || 0,
      ter: dayValues['dia_2'] || 0,
      qua: dayValues['dia_3'] || 0,
      qui: dayValues['dia_4'] || 0,
      sex: dayValues['dia_5'] || 0,
      sab: dayValues['dia_6'] || 0,
      total,
    };
  });

  return { weekDays, rows };
}

// Dynamic monthly rebenefício 31 days tracker calculated directly from entries
export function getMonthlyRebeneficioFromEntries(entries: ProductionEntry[], yearMonthStr: string, customMetaDiaria?: number): RebeneficioDaily[] {
  let year = new Date().getFullYear();
  let month = new Date().getMonth() + 1;

  if (yearMonthStr) {
    if (yearMonthStr.includes('-')) {
      const parts = yearMonthStr.split('-');
      if (parts[0] && parts[1]) {
        year = parseInt(parts[0], 10) || year;
        month = parseInt(parts[1], 10) || month;
      }
    } else if (yearMonthStr.includes('/')) {
      const parts = yearMonthStr.split('/');
      if (parts.length === 2) {
        month = parseInt(parts[0], 10) || month;
        year = parseInt(parts[1], 10) || year;
      } else if (parts.length >= 3) {
        month = parseInt(parts[1], 10) || month;
        year = parseInt(parts[2], 10) || year;
      }
    }
  }

  const targetMeta = customMetaDiaria !== undefined ? customMetaDiaria : loadRebeneficioTarget().metaDiaria;
  const daysInMonth = new Date(year, month, 0).getDate();
  const list: RebeneficioDaily[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const monthFormatted = String(month).padStart(2, '0');
    const dateIso = `${year}-${monthFormatted}-${dayStr}`;
    const diaFormatted = `${dayStr}/${monthFormatted}/${year}`;

    const matchingProd = entries.filter(e => e.data === dateIso && e.atividade === 'REBENEFÍCIO (PRODUÇÃO)');
    const matchingRep = entries.filter(e => e.data === dateIso && e.atividade === 'REBENEFÍCIO (REPASSE)');

    const producao = matchingProd.reduce((acc, curr) => acc + curr.qtddSacas, 0);
    const repasse = matchingRep.reduce((acc, curr) => acc + curr.qtddSacas, 0);

    list.push({
      dia: diaFormatted,
      dataIso: dateIso,
      producao,
      repasse,
      metaDiaria: targetMeta,
    });
  }

  return list;
}

// ==========================================
// UTILITIES & MAINTENANCE DATA & PERSISTENCE
// ==========================================

const STORAGE_KEY_ENERGY_DATA = 'talos_warehouse_energy_v3_v2';
const STORAGE_KEY_NC_DATA = 'talos_warehouse_nc_v3_v2';
const STORAGE_KEY_MAINTENANCE_DATA = 'talos_warehouse_maintenance_v3_v2';
const STORAGE_KEY_GAS_DATA = 'talos_warehouse_gas_v3_v2';

// 1. Initial 12 Months Energy Consumption Data
export const INITIAL_ENERGY_CONSUMPTION: EnergyConsumption[] = [];

export function loadEnergyData(): EnergyConsumption[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ENERGY_DATA);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to load energy data:', e);
  }
  return [];
}

export function saveEnergyData(data: EnergyConsumption[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ENERGY_DATA, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save energy data:', e);
  }
}

// 2. Realistic Simulated Non-Conformances for Coffee Warehouse
export const INITIAL_NON_CONFORMANCES: NonConformance[] = [];

export function loadNcData(): NonConformance[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NC_DATA);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to load NC data:', e);
  }
  return [];
}

export function saveNcData(data: NonConformance[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NC_DATA, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save NC data:', e);
  }
}

// 3. Maintenance Stats (8 Requested Categories with Open and Completed counts)
export const MAINTENANCE_CATEGORIES: MaintenanceCategoryType[] = [
  'Preventiva',
  'Preditiva',
  'Corretiva',
  'Emergencial',
  'Melhoria / Instalação',
  'Predial / Infraestrutura',
  'Segurança',
  'Calibração',
];

export const INITIAL_MAINTENANCE_STATS: MaintenanceStat[] = [];

export function loadMaintenanceData(): MaintenanceStat[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MAINTENANCE_DATA);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to load maintenance data:', e);
  }
  return [];
}

export function saveMaintenanceData(data: MaintenanceStat[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_MAINTENANCE_DATA, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save maintenance data:', e);
  }
}

export const INITIAL_GAS_CONSUMPTION: GasConsumption[] = [];

export function loadGasData(): GasConsumption[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_GAS_DATA);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to load gas data:', e);
  }
  return [];
}

export function saveGasData(data: GasConsumption[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_GAS_DATA, JSON.stringify(data));
  } catch (e) {
    console.error('Failed to save gas data:', e);
  }
}


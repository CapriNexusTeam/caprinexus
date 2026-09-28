import { Collaborator, OvertimeRecord } from './types';

// Base oficial dos colaboradores - Inicia estritamente vazia (derivada 100% dos usuários cadastrados no TALOS)
export const INITIAL_COLLABORATORS: Collaborator[] = [];

/**
 * Converte qualquer formato de hora do Excel (número fracionário 0.333, string decimal "0.770", 
 * ou texto "18:00", "8:30", "18:00:00") para o padrão estrito "HH:mm".
 */
export function parseExcelTime(val: any): string {
  if (val === null || val === undefined || val === '') return '00:00';

  // Se já for uma instância de Date
  if (val instanceof Date && !isNaN(val.getTime())) {
    const h = val.getHours();
    const m = val.getMinutes();
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // Se for string
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return '00:00';

    // Se tiver ':', pode ser "18:30" ou "18:30:00" ou "8:5"
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':');
      const h = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
      const m = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    // Se for string numérica (ex: "0.333", "0.77083", "0.552")
    const num = Number(trimmed.replace(',', '.'));
    if (!isNaN(num)) {
      return convertFractionToHHMM(num);
    }

    return '00:00';
  }

  // Se for número direto (serial do Excel)
  if (typeof val === 'number' && !isNaN(val)) {
    return convertFractionToHHMM(val);
  }

  return '00:00';
}

function convertFractionToHHMM(num: number): string {
  // Se for um número inteiro de horas (ex: 8, 17, 20)
  if (Number.isInteger(num) && num >= 1 && num <= 24) {
    const h = num % 24;
    return `${String(h).padStart(2, '0')}:00`;
  }

  // Apenas a fração do dia (1 dia = 24h = 1440 min)
  let dayFraction = num % 1;
  if (dayFraction < 0) dayFraction += 1;

  let totalMinutes = Math.round(dayFraction * 1440);

  // Se o número veio truncado a poucas casas decimais (ex: "0.770" ao invés de 0.7708333333333334)
  // 0.770 * 1440 = 1108.8 -> 1109 min (perdeu 1 minuto por truncamento para 3 casas, o original era 1110 = 18:30)
  // Se estiver a até 1 minuto de um múltiplo de 5 minutos, ajusta para o valor comercial exato
  const nearest5 = Math.round(totalMinutes / 5) * 5;
  if (Math.abs(totalMinutes - nearest5) <= 1) {
    const str = String(num);
    const decPart = str.split('.')[1] || str.split(',')[1] || '';
    if (decPart.length > 0 && decPart.length <= 4) {
      totalMinutes = nearest5;
    }
  }

  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// Helper para calcular a diferença em minutos entre hora de início e fim (suporta virada de noite)
export function calculateMinutes(inicio: any, fim: any): number {
  const normInicio = parseExcelTime(inicio);
  const normFim = parseExcelTime(fim);

  const [hI, mI] = normInicio.split(':').map(Number);
  const [hF, mF] = normFim.split(':').map(Number);
  if (isNaN(hI) || isNaN(mI) || isNaN(hF) || isNaN(mF)) return 0;

  const minInicio = hI * 60 + mI;
  const minFim = hF * 60 + mF;

  // Se a hora de fim for menor que o início (virada de noite / turno estendido)
  if (minFim < minInicio) {
    return (24 * 60 - minInicio) + minFim;
  }
  return Math.max(0, minFim - minInicio);
}

// Helper para formatar minutos em HH:mm
export function formatMinutesToHHMM(totalMinutes: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '00:00';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.floor(totalMinutes % 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Sanitiza um registro de hora extra garantindo que horaInicio, horaFim e totalHe estejam no formato correto
 */
export function sanitizeOvertimeRecord(record: OvertimeRecord): OvertimeRecord {
  const horaInicio = parseExcelTime(record.horaInicio);
  const horaFim = parseExcelTime(record.horaFim);
  const totalHeMinutos = calculateMinutes(horaInicio, horaFim);
  const totalHeFormatado = formatMinutesToHHMM(totalHeMinutos);

  return {
    ...record,
    horaInicio,
    horaFim,
    totalHeMinutos,
    totalHeFormatado,
  };
}

// Registros iniciais oficiais: inicia estritamente vazio (sem dados fictícios/demonstração)
export const INITIAL_OVERTIME_RECORDS: OvertimeRecord[] = [];

export const COLLAB_STORAGE_KEY = 'talos_he_collaborators_v4';
export const OVERTIME_STORAGE_KEY = 'talos_he_overtime_records_v4';

// Nomes legados de demonstração a serem permanentemente expurgados
const LEGACY_MOCK_NAMES = new Set([
  'Valter Junior',
  'Wilian Rodrigues',
  'Gustavo Santos',
  'Carlos Eduardo Mendes',
  'Marcos Vinícius Silva',
  'Alexandre Costa',
  'Claudio Ferreira',
  'Lucas Gabriel',
]);

export const loadStoredCollaborators = (): Collaborator[] => {
  return [];
};

export const saveStoredCollaborators = (data: Collaborator[]) => {
  try {
    localStorage.setItem(COLLAB_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const loadStoredOvertimeRecords = (): OvertimeRecord[] => {
  try {
    // Limpeza ativa de chaves antigas com dados fictícios
    try {
      localStorage.removeItem('talos_he_collaborators_v2');
      localStorage.removeItem('talos_he_collaborators_v3');
      localStorage.removeItem('talos_he_overtime_records_v1');
      localStorage.removeItem('talos_he_overtime_records_v2');
    } catch (_) {}

    const raw = localStorage.getItem(OVERTIME_STORAGE_KEY) || localStorage.getItem('talos_he_overtime_records_v3');
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Sanitização profunda: remove registros com ID mockado ('he-2026-00X') ou colaboradores fantasmas
        const sanitized = parsed.filter(r => {
          if (!r || typeof r !== 'object') return false;
          if (typeof r.id === 'string' && r.id.startsWith('he-2026-0')) return false;
          if (LEGACY_MOCK_NAMES.has(r.colaborador)) return false;
          return true;
        });

        // Grava exclusivamente na chave v4 limpa
        localStorage.setItem(OVERTIME_STORAGE_KEY, JSON.stringify(sanitized));
        try { localStorage.removeItem('talos_he_overtime_records_v3'); } catch (_) {}
        return sanitized;
      }
    }
  } catch (_) {}
  return [];
};

export const saveStoredOvertimeRecords = (data: OvertimeRecord[]) => {
  try {
    localStorage.setItem(OVERTIME_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
};

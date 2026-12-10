import { ShiftPreset } from '../../services/warehouseData';

export interface CalcInterval {
  id: string;
  start: string;
  end: string;
}

export const parseFormattedSacas = (val: string | number | undefined | null): number => {
  if (typeof val === 'number') {
    if (isNaN(val) || val <= 0) return 0;
    if (val > 1000000) {
      const s = String(val);
      const match = s.match(/^(\d{1,5})0{6,}\d*$/);
      return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
    }
    return Math.round(val);
  }
  if (!val) return 0;
  const str = String(val).trim();
  if (!str) return 0;

  let cleanStr = str;
  if (cleanStr.includes('.') && cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/\./g, '').replace(/,/g, '.');
  } else if (cleanStr.includes(',')) {
    cleanStr = cleanStr.replace(/,/g, '.');
  } else if (cleanStr.includes('.')) {
    const parts = cleanStr.split('.');
    if (parts.length > 2) {
      cleanStr = cleanStr.replace(/\./g, '');
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      cleanStr = cleanStr.replace(/\./g, '');
    }
  }

  const num = parseFloat(cleanStr);
  if (isNaN(num) || num <= 0) return 0;

  if (num > 1000000) {
    const s = String(Math.round(num));
    const match = s.match(/^(\d{1,5})0{6,}\d*$/);
    return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
  }

  return Math.round(num);
};

export const formatSacasDisplay = (val: string | number | undefined | null): string => {
  if (val === '' || val === undefined || val === null) return '';
  const num = parseFormattedSacas(val);
  return num.toLocaleString('pt-BR');
};

const AUTO_SHIFT_MODE_KEY = 'warehouse_auto_shift_mode';

export const loadAutoShiftMode = (): boolean => {
  try {
    const val = localStorage.getItem(AUTO_SHIFT_MODE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
};

export const saveAutoShiftMode = (enabled: boolean): void => {
  try {
    localStorage.setItem(AUTO_SHIFT_MODE_KEY, String(enabled));
  } catch {}
};

export const getAutoShiftPresetForDate = (dateStr: string, presets: ShiftPreset[]): ShiftPreset | null => {
  if (!dateStr || !presets || presets.length === 0) return null;
  try {
    const parts = dateStr.split('-').map(Number);
    if (parts.length < 3 || isNaN(parts[0]) || isNaN(parts[1]) || isNaN(parts[2])) return null;
    const [y, m, d] = parts;
    const dateObj = new Date(y, m - 1, d);
    const dayOfWeek = dateObj.getDay();

    if (dayOfWeek === 5) {
      const fri = presets.find(p => p.id === 'sexta' || p.name.toLowerCase().includes('sexta'));
      if (fri) return fri;
    } else if (dayOfWeek >= 1 && dayOfWeek <= 4) {
      const segQui = presets.find(p => p.id === 'seg_qui' || p.name.toLowerCase().includes('segunda'));
      if (segQui) return segQui;
    }
  } catch {
    return null;
  }
  return presets[0] || null;
};

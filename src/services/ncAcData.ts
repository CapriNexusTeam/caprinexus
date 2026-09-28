import { NcAcRecord } from '../types/ncAcTypes';

const STORAGE_KEY = 'talosq_nc_ac_records_v2';

export const INITIAL_NC_AC_RECORDS: NcAcRecord[] = [];

export const loadStoredNcAcRecords = (): NcAcRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Higienização: remover registros mock antigos prefixados com nc-rec-
        const sanitized = parsed.filter(item => {
          if (!item || typeof item !== 'object') return false;
          const id = String(item.id || '');
          if (id.startsWith('nc-rec-')) return false;
          return true;
        });
        return sanitized;
      }
    }
  } catch (err) {
    console.error('Failed to load NC/AC records from localStorage', err);
  }
  return [];
};

export const saveStoredNcAcRecords = (records: NcAcRecord[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.error('Failed to save NC/AC records to localStorage', err);
  }
};

export const generateNextNumRegistro = (existing: NcAcRecord[]): string => {
  const currentYear = new Date().getFullYear();
  const officialPrefix = `NC/AC-${currentYear}-`;
  const legacyPrefix = `NC-${currentYear}-`;
  
  let maxSeq = 0;
  existing.forEach(r => {
    if (r.numRegistro) {
      let numPart = NaN;
      if (r.numRegistro.startsWith(officialPrefix)) {
        numPart = parseInt(r.numRegistro.replace(officialPrefix, ''), 10);
      } else if (r.numRegistro.startsWith(legacyPrefix)) {
        numPart = parseInt(r.numRegistro.replace(legacyPrefix, ''), 10);
      }
      if (!isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `${officialPrefix}${String(nextSeq).padStart(3, '0')}`;
};

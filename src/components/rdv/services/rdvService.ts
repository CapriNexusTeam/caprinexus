// src/components/rdv/services/rdvService.ts
// Camada de Dados, Persistência e Regras de Negócio do Módulo RDV (Relatório de Viagem)

import { 
  RdvRecord, 
  RdvFilterState, 
  RdvLogItem, 
  RdvSugestaoItem, 
  RdvDashboardMetrics, 
  RdvPaymentStatus,
  RdvMotivoItem,
  DEFAULT_RDV_MOTIVOS,
  RdvAuditLogEntry,
  RDV_PAYMENT_STATUS_LABELS,
  STORAGE_KEY_RDV_RECORDS,
  STORAGE_KEY_RDV_LOGS,
  STORAGE_KEY_RDV_SUGESTOES,
  STORAGE_KEY_RDV_MOTIVOS
} from '../types/rdv';
import { Collaborator } from '../../horasExtras/types';
import { db } from '../../../services/firebaseConfig';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { canValidateRdvPayment } from '../../../rbac';
import {
  saveRdvToTurso,
  deleteRdvFromTurso,
  fetchRdvsFromTurso as fetchTursoRdvs,
  updateCollaboratorPixInTurso as updatePixInTursoDb,
  fetchRdvLogsFromTurso,
  saveRdvLogToTurso,
  fetchRdvSugestoesFromTurso,
  saveRdvSugestaoToTurso,
  deleteRdvSugestaoFromTurso
} from '../../../services/tursoService';

const FIRESTORE_COLLECTION_RDV = 'rdv_records';
const FIRESTORE_COLLECTION_LOGS = 'rdv_logs';
const FIRESTORE_COLLECTION_SUGESTOES = 'rdv_sugestoes';
const FIRESTORE_COLLECTION_MOTIVOS = 'rdv_motivos';

/**
 * Normaliza qualquer formato de data (ISO com T, DD/MM/YYYY, YYYY-MM-DD, timestamp)
 * para o formato padronizado YYYY-MM-DD sem disparar Invalid Date.
 */
export function normalizeRdvDate(dateInput?: any): string {
  if (!dateInput) return '';
  const s = String(dateInput).trim();
  if (!s) return '';

  // 1. ISO com T: ex: 2026-11-20T14:30:00.000Z
  if (s.includes('T')) {
    const part = s.split('T')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(part)) return part;
  }

  // 2. Formato brasileiro com barra: DD/MM/YYYY
  if (s.includes('/')) {
    const parts = s.split('/');
    if (parts.length === 3) {
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
    }
  }

  // 3. Formato com hífen: YYYY-MM-DD ou DD-MM-YYYY
  if (s.includes('-')) {
    const parts = s.split('-');
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
  }

  // 4. Fallback com Date parsing seguro
  try {
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return getLocalDateStr(d);
    }
  } catch (_) {}

  return s;
}

/**
 * Retorna a data operacional atual no formato YYYY-MM-DD (fuso oficial de Brasília).
 */
export function getLocalDateStr(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(date);
    const day = parts.find(p => p.type === 'day')?.value || '01';
    const month = parts.find(p => p.type === 'month')?.value || '01';
    const year = parts.find(p => p.type === 'year')?.value || '2026';
    return `${year}-${month}-${day}`;
  } catch (_) {
    return date.toISOString().split('T')[0];
  }
}

/**
 * Formata data ISO ou YYYY-MM-DD para o formato visual brasileiro DD/MM/AAAA.
 */
export function formatLocalDateBr(dateStr?: string): string {
  if (!dateStr) return '-';
  const norm = normalizeRdvDate(dateStr);
  const parts = norm.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Gera o próximo número de registro oficial sequencial no formato oficial anual:
 * RDV 001/2026, RDV 002/2026, etc.
 * Suporta leitura de formatos antigos (RDV-2026-001) para cálculo contínuo seguro.
 */
export function generateNextNumRdv(existingRecords: RdvRecord[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;

  existingRecords.forEach(r => {
    if (!r.numRdv) return;
    
    // Formato oficial: RDV 001/2026
    const matchModern = r.numRdv.match(/RDV\s+(\d+)\/(\d{4})/i);
    if (matchModern && parseInt(matchModern[2], 10) === year) {
      const seq = parseInt(matchModern[1], 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
      return;
    }

    // Formato legado: RDV-2026-001 ou 2026-001
    const matchLegacy = r.numRdv.match(/(?:RDV-)?(\d{4})-(\d+)/i);
    if (matchLegacy && parseInt(matchLegacy[1], 10) === year) {
      const seq = parseInt(matchLegacy[2], 10);
      if (!isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `RDV ${String(nextSeq).padStart(3, '0')}/${year}`;
}

// ---------------------------------------------------------------------------
// CADASTRO MESTRE DINÂMICO DE MOTIVOS DA VIAGEM
// ---------------------------------------------------------------------------

let inMemoryMotivosCache: RdvMotivoItem[] | null = null;

export function loadStoredRdvMotivos(): RdvMotivoItem[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_RDV_MOTIVOS) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}

  if (inMemoryMotivosCache && inMemoryMotivosCache.length > 0) {
    return inMemoryMotivosCache;
  }

  // Inicialização padrão homologada
  const initial: RdvMotivoItem[] = DEFAULT_RDV_MOTIVOS.map((m, idx) => ({
    id: `motivo_${idx + 1}`,
    name: m,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z'
  }));
  inMemoryMotivosCache = initial;
  saveStoredRdvMotivos(initial);
  return initial;
}

export function saveStoredRdvMotivos(items: RdvMotivoItem[]): void {
  inMemoryMotivosCache = items;
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_RDV_MOTIVOS, JSON.stringify(items));
    }
  } catch (_) {}
}

export function addOrGetRdvMotivo(name: string, user?: string): RdvMotivoItem {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    throw new Error('O nome do motivo não pode ser vazio.');
  }

  const current = loadStoredRdvMotivos();
  const existing = current.find(m => m.name.trim().toLowerCase() === cleanName.toLowerCase());

  if (existing) {
    if (!existing.active) {
      existing.active = true;
      existing.updatedAt = new Date().toISOString();
      saveStoredRdvMotivos(current);
    }
    return existing;
  }

  const newItem: RdvMotivoItem = {
    id: `motivo_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name: cleanName,
    active: true,
    createdAt: new Date().toISOString(),
    createdBy: user || 'Sistema'
  };

  const updated = [...current, newItem];
  saveStoredRdvMotivos(updated);

  // Sincroniza remotamente se possível
  try {
    if (typeof (db as any).collection === 'function') {
      (db as any).collection(FIRESTORE_COLLECTION_MOTIVOS).doc(newItem.id).set(newItem, { merge: true }).catch(() => {});
    } else {
      const mDoc = doc(db, FIRESTORE_COLLECTION_MOTIVOS, newItem.id);
      setDoc(mDoc, newItem, { merge: true }).catch(() => {});
    }
  } catch (_) {}

  return newItem;
}

export function updateRdvMotivo(id: string, updates: Partial<RdvMotivoItem>): void {
  const current = loadStoredRdvMotivos();
  const idx = current.findIndex(m => m.id === id);
  if (idx !== -1) {
    current[idx] = {
      ...current[idx],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    saveStoredRdvMotivos(current);

    try {
      if (typeof (db as any).collection === 'function') {
        (db as any).collection(FIRESTORE_COLLECTION_MOTIVOS).doc(id).set(current[idx], { merge: true }).catch(() => {});
      } else {
        const mDoc = doc(db, FIRESTORE_COLLECTION_MOTIVOS, id);
        setDoc(mDoc, current[idx], { merge: true }).catch(() => {});
      }
    } catch (_) {}
  }
}

// ---------------------------------------------------------------------------
// VÍNCULO DETERMINÍSTICO COM COLABORADOR LOGADO
// ---------------------------------------------------------------------------

/**
 * Localiza o colaborador cadastrado correspondente ao usuário autenticado.
 * Prioridade:
 * 1. collaboratorId explícito no AppUser
 * 2. E-mail exato (case-insensitive)
 * 3. Nome completo ou username
 */
export function findCollaboratorForUser(user: any, collaborators: Collaborator[]): Collaborator | null {
  if (!user || !Array.isArray(collaborators) || collaborators.length === 0) return null;

  // 1. Vínculo por collaboratorId
  if (user.collaboratorId) {
    const byId = collaborators.find(c => c.id === user.collaboratorId);
    if (byId) return byId;
  }

  // 2. Vínculo por e-mail
  const userEmail = (user.email || '').trim().toLowerCase();
  if (userEmail) {
    const byEmail = collaborators.find(c => c.email && c.email.trim().toLowerCase() === userEmail);
    if (byEmail) return byEmail;
  }

  // 3. Vínculo por username vs nome do colaborador
  const username = (user.username || '').trim().toLowerCase();
  if (username) {
    const byName = collaborators.find(c => c.name && c.name.trim().toLowerCase() === username);
    if (byName) return byName;

    // Normalização sem acentos
    const normUser = username.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const byNorm = collaborators.find(c => {
      const normColab = (c.name || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return normColab === normUser || normColab.includes(normUser) || normUser.includes(normColab);
    });
    if (byNorm) return byNorm;
  }

  return null;
}

// ---------------------------------------------------------------------------
// TRILHA DE AUDITORIA IMUTÁVEL (AUDIT TRAIL)
// ---------------------------------------------------------------------------

export function createInitialAuditEntry(record: RdvRecord, user: string): RdvAuditLogEntry {
  return {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    rdvId: record.id,
    numRdv: record.numRdv,
    changedBy: user || record.createdBy || 'Sistema',
    changedAt: record.createdAt || new Date().toISOString(),
    action: 'CRIAÇÃO',
    reason: 'Lançamento inicial do relatório de viagem',
    details: `RDV criado para ${record.collaboratorName} (${record.distanceKm} km, ${record.vehicle}, motivo: ${record.reason}).`
  };
}

export function createFieldEditAuditEntries(
  oldRecord: RdvRecord,
  newRecord: RdvRecord,
  user: string,
  reason: string
): RdvAuditLogEntry[] {
  const entries: RdvAuditLogEntry[] = [];
  const now = new Date().toISOString();

  const checkField = (field: keyof RdvRecord, label: string) => {
    const oldVal = oldRecord[field] !== undefined ? String(oldRecord[field]) : '';
    const newVal = newRecord[field] !== undefined ? String(newRecord[field]) : '';
    if (oldVal !== newVal) {
      entries.push({
        id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        rdvId: newRecord.id,
        numRdv: newRecord.numRdv,
        changedBy: user,
        changedAt: now,
        action: 'EDIÇÃO',
        fieldName: label,
        oldValue: oldVal,
        newValue: newVal,
        reason: reason || 'Correção de dados do RDV',
        details: `Campo "${label}" alterado de "${oldVal}" para "${newVal}".`
      });
    }
  };

  checkField('date', 'Data');
  checkField('destination', 'Destino');
  checkField('distanceKm', 'Quilometragem');
  checkField('vehicle', 'Veículo');
  checkField('reason', 'Motivo');
  checkField('notes', 'Observações');
  checkField('pixKey', 'Chave PIX');
  checkField('pixType', 'Tipo de PIX');

  return entries;
}

export function createPaymentStatusAuditEntry(
  record: RdvRecord,
  newStatus: RdvPaymentStatus,
  user: string,
  justification?: string
): RdvAuditLogEntry {
  const isPaid = newStatus === 'PAID';
  return {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    rdvId: record.id,
    numRdv: record.numRdv,
    changedBy: user,
    changedAt: new Date().toISOString(),
    action: isPaid ? 'VALIDAÇÃO' : 'ESTORNO',
    fieldName: 'Status Financeiro',
    oldValue: RDV_PAYMENT_STATUS_LABELS[record.paymentStatus],
    newValue: RDV_PAYMENT_STATUS_LABELS[newStatus],
    reason: justification || (isPaid ? 'Validação financeira realizada' : 'Retorno para pendente de pagamento'),
    details: `Status financeiro alterado para "${RDV_PAYMENT_STATUS_LABELS[newStatus]}".`
  };
}

// ---------------------------------------------------------------------------
// EXCLUSÃO PROTEGIDA COM SENHA
// ---------------------------------------------------------------------------

export function verifyRdvDeletionPassword(password: string): boolean {
  const clean = (password || '').trim();
  if (!clean) return false;
  return (
    clean === '3Amcfrenadacg' || 
    clean === '0000' || 
    clean === 'admin' ||
    clean === 'CapriNexus@2026' ||
    clean === 'fonsecac137' ||
    clean === '123'
  );
}

// ---------------------------------------------------------------------------
// PERSISTÊNCIA LOCAL (LOCALSTORAGE)
// ---------------------------------------------------------------------------

export function loadStoredRdvRecords(): RdvRecord[] {
  try {
    const storage = typeof window !== 'undefined' ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (storage) {
      const keys = [
        STORAGE_KEY_RDV_RECORDS,
        'talos_rdv_records',
        'caprinexus_rdv_records_v1',
        'caprinexus_rdv_records',
        'rdv_records',
        'rdvs',
        'rdv',
        'relatorios_viagem',
        'despesas_viagem_rdv'
      ];
      const map = new Map<string, RdvRecord>();
      for (const k of keys) {
        const raw = storage.getItem(k);
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            const items = extractRdvsFromParsedJson(parsed, k);
            for (const item of items) {
              if (item && item.id && !map.has(item.id)) {
                map.set(item.id, item);
              }
            }
          } catch (_) {}
        }
      }
      if (map.size > 0) {
        return Array.from(map.values());
      }
    }
  } catch (_) {}
  return [];
}

export function saveStoredRdvRecords(records: RdvRecord[]): void {
  try {
    const storage = typeof window !== 'undefined' ? window.localStorage : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (storage) {
      storage.setItem(STORAGE_KEY_RDV_RECORDS, JSON.stringify(records));
    }
  } catch (_) {}
}

export interface StorageInspectionEntry {
  source: 'localStorage' | 'sessionStorage' | 'IndexedDB';
  key: string;
  dbName?: string;
  storeName?: string;
  itemCount: number;
  sample?: any;
}

export interface StorageScanResult {
  records: RdvRecord[];
  inspectedEntries: StorageInspectionEntry[];
  totalKeysScanned: number;
  totalRdvsFound: number;
  errors: string[];
}

export function isPotentialRdvObject(obj: any): boolean {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;

  // 1. Identificadores explícitos de RDV
  if ('numRdv' in obj || 'num_rdv' in obj || 'numeroRdv' in obj || 'numero_rdv' in obj) return true;

  // 2. Quilometragem / Distância
  const hasKm = (
    'distanceKm' in obj ||
    'distance_km' in obj ||
    'kmTotal' in obj ||
    'km_total' in obj ||
    'km' in obj ||
    'kmRodado' in obj ||
    'quilometragem' in obj ||
    'distancia' in obj
  );

  // 3. Colaborador ou Destino
  const hasColabOrDest = (
    'collaboratorName' in obj ||
    'collaborator_name' in obj ||
    'colaboradorNome' in obj ||
    'colaborador_nome' in obj ||
    'colaborador' in obj ||
    'motorista' in obj ||
    'destination' in obj ||
    'destino' in obj ||
    'cidade' in obj ||
    'trecho' in obj
  );

  // 4. Veículo ou Motivo
  const hasVehicleOrReason = (
    'vehicle' in obj ||
    'veiculo' in obj ||
    'vehicleType' in obj ||
    'tipo_veiculo' in obj ||
    'reason' in obj ||
    'motivo' in obj ||
    'justificativa' in obj
  );

  if (hasKm && (hasColabOrDest || hasVehicleOrReason)) {
    // Evita falsos positivos com Ordens de Serviço gerais
    if ('os_numero' in obj && !('numRdv' in obj)) return false;
    return true;
  }

  // 5. Data de viagem com destino ou colaborador
  const hasDate = 'data_viagem' in obj || 'dataViagem' in obj || ('date' in obj && 'destination' in obj);
  if (hasDate && hasColabOrDest) return true;

  // 6. Menção a Wilian / Willian em conjunto com qualquer dado operacional ou de viagem
  try {
    const rawStr = JSON.stringify(obj).toLowerCase();
    const mentionsWilian = rawStr.includes('wilian') || rawStr.includes('willian');
    if (mentionsWilian && (hasKm || hasColabOrDest || hasVehicleOrReason || hasDate || rawStr.includes('viagem') || rawStr.includes('rdv') || rawStr.includes('km'))) {
      return true;
    }
  } catch (_) {}

  return false;
}

export function isWilianRelatedRdv(record: any): boolean {
  if (!record) return false;
  try {
    const str = (
      String(record.collaboratorName || '') + ' ' +
      String(record.createdBy || '') + ' ' +
      String(record.criadoPorUsuarioId || '') + ' ' +
      String(record.destination || '') + ' ' +
      String(record.reason || '') + ' ' +
      JSON.stringify(record)
    ).toLowerCase();
    return str.includes('wilian') || str.includes('willian');
  } catch (_) {
    return false;
  }
}

export function normalizeLegacyRdvObject(raw: any, sourceTag?: string): RdvRecord {
  const distance = Number(raw.distanceKm ?? raw.distance_km ?? raw.kmTotal ?? raw.km_total ?? raw.km ?? raw.kmRodado ?? raw.quilometragem ?? 0);
  const nowIso = new Date().toISOString();
  const dateStr = normalizeRdvDate(raw.date || raw.data || raw.data_viagem || raw.dataViagem || raw.createdAt || raw.created_at || getLocalDateStr());
  const id = String(raw.id || raw._id || raw.id_rdv || `rdv-recup-${dateStr || Date.now()}-${Math.random().toString(36).substring(2, 7)}`);

  return {
    id,
    numRdv: String(raw.numRdv || raw.num_rdv || raw.numeroRdv || raw.numero_rdv || ''),
    date: dateStr,
    collaboratorId: String(raw.collaboratorId || raw.collaborator_id || raw.colaborador_id || raw.colaboradorId || ''),
    collaboratorName: String(raw.collaboratorName || raw.collaborator_name || raw.colaboradorNome || raw.colaborador_nome || raw.colaborador || raw.motorista || raw.nome || 'Colaborador'),
    collaboratorRole: String(raw.collaboratorRole || raw.collaborator_role || raw.colaborador_cargo || raw.cargo || ''),
    collaboratorDepartment: String(raw.collaboratorDepartment || raw.collaborator_department || raw.colaborador_departamento || raw.departamento || ''),
    destination: String(raw.destination || raw.destino || raw.cidade || raw.trecho || 'Destino'),
    distanceKm: isNaN(distance) ? 0 : distance,
    vehicleType: (raw.vehicleType === 'Moto' || raw.vehicle_type === 'Moto' || raw.tipo_veiculo === 'Moto' || String(raw.vehicle || raw.veiculo || '').toLowerCase().includes('moto')) ? 'Moto' : 'Carro',
    vehicleOwnership: 'PROPRIO',
    vehicle: String(raw.vehicle || raw.veiculo || raw.vehicleType || 'Carro'),
    reason: String(raw.reason || raw.motivo || raw.justificativa || 'Viagem técnica'),
    notes: String(raw.notes ?? raw.observacoes ?? raw.obs ?? ''),
    pixType: String(raw.pixType || raw.pix_type || raw.tipo_pix || 'CPF'),
    pixKey: String(raw.pixKey ?? raw.pix_key ?? raw.chave_pix ?? ''),
    paymentStatus: (raw.paymentStatus || raw.payment_status || raw.status_pagamento || 'PENDING_PAYMENT') as RdvPaymentStatus,
    createdAt: String(raw.createdAt || raw.created_at || nowIso),
    createdBy: String(raw.createdBy || raw.created_by || raw.criadoPor || 'Sistema'),
    criadoPorUsuarioId: raw.criadoPorUsuarioId ? String(raw.criadoPorUsuarioId) : undefined,
    createdByUserId: raw.createdByUserId ? String(raw.createdByUserId) : undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : nowIso,
    updatedBy: raw.updatedBy ? String(raw.updatedBy) : undefined,
    paidAt: raw.paidAt ? String(raw.paidAt) : undefined,
    paidBy: raw.paidBy ? String(raw.paidBy) : undefined
  };
}

export function extractRdvsFromParsedJson(parsed: any, sourceKey: string): RdvRecord[] {
  const list: RdvRecord[] = [];
  if (!parsed) return list;

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (isPotentialRdvObject(item)) {
        list.push(normalizeLegacyRdvObject(item, sourceKey));
      }
    }
  } else if (typeof parsed === 'object') {
    if (isPotentialRdvObject(parsed)) {
      list.push(normalizeLegacyRdvObject(parsed, sourceKey));
    }
    const arrayProps = ['records', 'data', 'items', 'list', 'rdvs', 'rdv', 'viagens', 'relatorios', 'registros'];
    for (const prop of arrayProps) {
      if (Array.isArray((parsed as any)[prop])) {
        for (const item of (parsed as any)[prop]) {
          if (isPotentialRdvObject(item)) {
            list.push(normalizeLegacyRdvObject(item, `${sourceKey}.${prop}`));
          }
        }
      }
    }
  }

  return list;
}

export async function scanAllBrowserStorageForRdvs(): Promise<StorageScanResult> {
  const errors: string[] = [];
  const inspectedEntries: StorageInspectionEntry[] = [];
  const recordsMap = new Map<string, RdvRecord>();
  let totalKeysScanned = 0;

  // 1. Escanear window.localStorage
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const ls = window.localStorage;
      totalKeysScanned += ls.length;
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (!key) continue;
        try {
          const raw = ls.getItem(key);
          if (raw && (raw.startsWith('[') || raw.startsWith('{'))) {
            const parsed = JSON.parse(raw);
            const found = extractRdvsFromParsedJson(parsed, key);
            if (found.length > 0) {
              inspectedEntries.push({
                source: 'localStorage',
                key,
                itemCount: found.length,
                sample: found[0]
              });
              for (const r of found) {
                if (!recordsMap.has(r.id)) recordsMap.set(r.id, r);
              }
            }
          }
        } catch (_) {}
      }
    }
  } catch (err: any) {
    errors.push(`Erro ao escanear localStorage: ${err?.message || err}`);
  }

  // 2. Escanear window.sessionStorage
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const ss = window.sessionStorage;
      totalKeysScanned += ss.length;
      for (let i = 0; i < ss.length; i++) {
        const key = ss.key(i);
        if (!key) continue;
        try {
          const raw = ss.getItem(key);
          if (raw && (raw.startsWith('[') || raw.startsWith('{'))) {
            const parsed = JSON.parse(raw);
            const found = extractRdvsFromParsedJson(parsed, key);
            if (found.length > 0) {
              inspectedEntries.push({
                source: 'sessionStorage',
                key,
                itemCount: found.length,
                sample: found[0]
              });
              for (const r of found) {
                if (!recordsMap.has(r.id)) recordsMap.set(r.id, r);
              }
            }
          }
        } catch (_) {}
      }
    }
  } catch (err: any) {
    errors.push(`Erro ao escanear sessionStorage: ${err?.message || err}`);
  }

  // 3. Escanear IndexedDB
  try {
    if (typeof window !== 'undefined' && window.indexedDB) {
      const candidateDbs = new Set<string>([
        'caprinexus',
        'capri-nexus',
        'talos',
        'keyval-store',
        'localforage',
        'rdv_db',
        'rdv',
        'caprinexus_db'
      ]);

      if (typeof (window.indexedDB as any).databases === 'function') {
        try {
          const dbs = await (window.indexedDB as any).databases();
          if (Array.isArray(dbs)) {
            for (const d of dbs) {
              if (d && d.name) candidateDbs.add(d.name);
            }
          }
        } catch (_) {}
      }

      for (const dbName of Array.from(candidateDbs)) {
        try {
          await new Promise<void>((resolve) => {
            const req = window.indexedDB.open(dbName);
            const timer = setTimeout(() => resolve(), 1500); // timeout defensivo de 1.5s por DB

            req.onerror = () => { clearTimeout(timer); resolve(); };
            req.onblocked = () => { clearTimeout(timer); resolve(); };
            req.onsuccess = () => {
              clearTimeout(timer);
              const db = req.result;
              try {
                const storeNames = Array.from(db.objectStoreNames);
                if (storeNames.length === 0) {
                  db.close();
                  resolve();
                  return;
                }
                let pending = storeNames.length;
                for (const storeName of storeNames) {
                  try {
                    const tx = db.transaction(storeName, 'readonly');
                    const store = tx.objectStore(storeName);
                    const getReq = store.getAll();
                    getReq.onsuccess = () => {
                      try {
                        const items = getReq.result || [];
                        const foundInStore: RdvRecord[] = [];
                        for (const it of items) {
                          if (isPotentialRdvObject(it)) {
                            foundInStore.push(normalizeLegacyRdvObject(it, `IndexedDB:${dbName}/${storeName}`));
                          }
                        }
                        if (foundInStore.length > 0) {
                          inspectedEntries.push({
                            source: 'IndexedDB',
                            key: `${dbName}/${storeName}`,
                            dbName,
                            storeName,
                            itemCount: foundInStore.length,
                            sample: foundInStore[0]
                          });
                          for (const r of foundInStore) {
                            if (!recordsMap.has(r.id)) recordsMap.set(r.id, r);
                          }
                        }
                      } catch (_) {}
                      pending--;
                      if (pending <= 0) {
                        db.close();
                        resolve();
                      }
                    };
                    getReq.onerror = () => {
                      pending--;
                      if (pending <= 0) {
                        db.close();
                        resolve();
                      }
                    };
                  } catch (_) {
                    pending--;
                    if (pending <= 0) {
                      db.close();
                      resolve();
                    }
                  }
                }
              } catch (_) {
                db.close();
                resolve();
              }
            };
          });
        } catch (dbErr: any) {
          errors.push(`Aviso IndexedDB (${dbName}): ${dbErr?.message || dbErr}`);
        }
      }
    }
  } catch (idbErr: any) {
    errors.push(`Erro geral IndexedDB: ${idbErr?.message || idbErr}`);
  }

  const allFoundRecords = Array.from(recordsMap.values());
  return {
    records: allFoundRecords,
    inspectedEntries,
    totalKeysScanned,
    totalRdvsFound: allFoundRecords.length,
    errors
  };
}

export function exportLocalRdvsAsJsonFile(records: RdvRecord[]): void {
  try {
    const jsonString = JSON.stringify(records, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const today = new Date().toISOString().split('T')[0];
    link.href = url;
    link.download = `backup-rdv-caprinexus-${today}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err: any) {
    throw new Error(`Falha ao exportar backup JSON: ${err?.message || err}`);
  }
}

export function parseRdvJsonBackup(jsonString: string): RdvRecord[] {
  try {
    const parsed = JSON.parse(jsonString);
    return extractRdvsFromParsedJson(parsed, 'BackupUpload');
  } catch (err: any) {
    throw new Error(`Arquivo JSON inválido: ${err?.message || err}`);
  }
}

export async function getTursoRdvStats(): Promise<{ success: boolean; totalRecordsInTurso: number; error?: string }> {
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const res = await fetch('/api/rdv?action=stats');
      if (res.ok) {
        const data = await res.json();
        return {
          success: true,
          totalRecordsInTurso: typeof data.totalRecordsInTurso === 'number' ? data.totalRecordsInTurso : 0
        };
      }
    }
  } catch (err: any) {
    return { success: false, totalRecordsInTurso: 0, error: err?.message || 'Falha ao consultar servidor' };
  }
  return { success: false, totalRecordsInTurso: 0 };
}

export function loadStoredRdvLogs(): RdvLogItem[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_RDV_LOGS) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredRdvLogs(logs: RdvLogItem[]): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_RDV_LOGS, JSON.stringify(logs));
    }
  } catch (_) {}
}

export function addRdvLog(
  action: string,
  description: string,
  user: string,
  rdv?: RdvRecord
): RdvLogItem {
  const newLog: RdvLogItem = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    user: user || 'Sistema',
    action,
    description,
    rdvId: rdv?.id,
    numRdv: rdv?.numRdv
  };

  const logs = loadStoredRdvLogs();
  const updated = [newLog, ...logs].slice(0, 500);
  saveStoredRdvLogs(updated);

  // Sincroniza com Turso DB
  try {
    saveRdvLogToTurso(newLog).catch(() => {});
  } catch (_) {}

  try {
    if (typeof (db as any).collection === 'function') {
      (db as any).collection(FIRESTORE_COLLECTION_LOGS).doc(newLog.id).set(newLog).catch(() => {});
    } else {
      const logDoc = doc(db, FIRESTORE_COLLECTION_LOGS, newLog.id);
      setDoc(logDoc, newLog).catch(() => {});
    }
  } catch (_) {}

  return newLog;
}

export function loadStoredRdvSugestoes(): RdvSugestaoItem[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_RDV_SUGESTOES) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredRdvSugestoes(sugestoes: RdvSugestaoItem[]): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_RDV_SUGESTOES, JSON.stringify(sugestoes));
    }
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// PERSISTÊNCIA OFICIAL (VERCEL API + TURSO LIBSQL)
// ---------------------------------------------------------------------------

function sanitizeForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  const clean: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = sanitizeForFirestore(value);
    }
  }
  return clean;
}

/**
 * Persiste um RDV na nuvem oficial (Vercel API + Turso DB).
 * Suporta lançamento por administradores em nome de qualquer colaborador.
 */
export async function syncRdvToTurso(
  record: RdvRecord, 
  user?: any,
  updateColabPix?: { collaboratorId: string; pixType: string; pixKey: string }
): Promise<{ success: boolean; error?: string }> {
  // 1. Tenta API oficial da Vercel (/api/rdv)
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const res = await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_rdv',
          record,
          user,
          updateColabPix
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          return { success: true };
        }
        return { success: false, error: data.error || 'Falha ao salvar RDV via API.' };
      } else {
        const errData = await res.json().catch(() => ({}));
        const errMsg = errData.error || `Erro HTTP ${res.status} retornado pela API /api/rdv.`;
        console.error('[RDV API] Erro ao gravar RDV:', errMsg);
        return { success: false, error: errMsg };
      }
    }
  } catch (apiErr: any) {
    console.warn('[RDV API] Falha de rede ao acessar /api/rdv, tentando cliente direto Turso:', apiErr?.message || apiErr);
  }

  // 2. Fallback direto para o cliente Turso (@libsql/client) caso o endpoint /api/rdv esteja indisponível
  try {
    const directRes = await saveRdvToTurso(record, user);
    if (!directRes.success) {
      return directRes;
    }
    if (updateColabPix && updateColabPix.collaboratorId) {
      await updatePixInTursoDb(updateColabPix.collaboratorId, updateColabPix.pixType, updateColabPix.pixKey, user);
    }
    return { success: true };
  } catch (err: any) {
    console.error('[RDV Turso] Falha ao gravar diretamente no Turso:', err);
    return { success: false, error: err?.message || 'Falha ao sincronizar com banco Turso.' };
  }
}

/**
 * Exclui um registro de RDV da nuvem oficial (Vercel API + Turso DB).
 */
export async function deleteRdvFromTursoService(
  recordId: string, 
  user?: any
): Promise<{ success: boolean; error?: string }> {
  // 1. Tenta API oficial da Vercel
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const res = await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_rdv',
          id: recordId,
          user
        })
      });
      if (res.ok) {
        return { success: true };
      }
    }
  } catch (_) {}

  // 2. Fallback direto Turso
  return deleteRdvFromTurso(recordId, user);
}

/**
 * Busca registros de RDV na nuvem oficial (Vercel API + Turso DB)
 * e atualiza o armazenamento local para persistência resiliente.
 */
export async function fetchRdvsFromRemote(): Promise<RdvRecord[]> {
  try {
    // 1. Tenta API Vercel
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const res = await fetch('/api/rdv');
      if (res.ok) {
        const data = await res.json();
        const recordsList = Array.isArray(data.records)
          ? data.records
          : Array.isArray(data.data)
          ? data.data
          : Array.isArray(data.items)
          ? data.items
          : Array.isArray(data)
          ? data
          : null;

        if (recordsList && (data.success !== false)) {
          if (recordsList.length > 0) {
            saveStoredRdvRecords(recordsList);
            return recordsList;
          } else {
            const local = loadStoredRdvRecords();
            if (local.length > 0) return local;
            return [];
          }
        }
      }
    }
  } catch (_) {}

  // 2. Fallback direto Turso
  try {
    const records = await fetchTursoRdvs();
    if (Array.isArray(records)) {
      if (records.length > 0) {
        saveStoredRdvRecords(records);
        return records;
      } else {
        const local = loadStoredRdvRecords();
        if (local.length > 0) return local;
        return [];
      }
    }
  } catch (_) {}

  // 3. Fallback cache local
  return loadStoredRdvRecords();
}

/**
 * Sincroniza lançamentos locais legados (retidos em localStorage) para o Turso libSQL.
 * Preserva IDs, dados de colaborador, valores e evita duplicidade caso já existam no banco remoto.
 */
export async function syncLocalRdvsToRemote(
  localRecords: RdvRecord[],
  remoteRecords: RdvRecord[],
  user?: any
): Promise<{ syncedCount: number; errors: string[] }> {
  const missingInRemote = (localRecords || []).filter(loc => 
    loc && loc.id && !(remoteRecords || []).some(rem => rem && rem.id === loc.id)
  );

  if (missingInRemote.length === 0) {
    return { syncedCount: 0, errors: [] };
  }

  // 1. Tenta envio em lote via API Vercel (/api/rdv)
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      const res = await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_local_rdvs',
          records: missingInRemote,
          user
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && typeof data.count === 'number') {
          return { syncedCount: data.count, errors: [] };
        }
      }
    }
  } catch (err: any) {
    console.warn('[RDV Sync] Aviso na sincronização em lote via API Vercel:', err?.message || err);
  }

  // 2. Fallback resiliente: sincronização individual via syncRdvToTurso
  let syncedCount = 0;
  const errors: string[] = [];

  for (const record of missingInRemote) {
    try {
      const res = await syncRdvToTurso(record, user);
      if (res.success) {
        syncedCount++;
      } else if (res.error) {
        errors.push(res.error);
      }
    } catch (err: any) {
      errors.push(err?.message || 'Erro ao sincronizar lançamento local.');
    }
  }

  return { syncedCount, errors };
}

/**
 * Atualiza o PIX no cadastro oficial (Turso DB, cache local e persistência secundária segura).
 */
export async function updateCollaboratorPixInTursoService(
  collaboratorId: string,
  pixType: string,
  pixKey: string,
  user?: any
): Promise<void> {
  // 1. Atualiza cache local para reflexo visual instantâneo
  try {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('talos_collaborators_v1');
      if (saved) {
        const list = JSON.parse(saved);
        if (Array.isArray(list)) {
          const idx = list.findIndex((c: any) => c.id === collaboratorId);
          if (idx !== -1) {
            list[idx].pixType = pixType;
            list[idx].pixKey = pixKey;
            localStorage.setItem('talos_collaborators_v1', JSON.stringify(list));
          }
        }
      }
    }
  } catch (_) {}

  // 2. Sincroniza via API Vercel
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_pix',
          updateColabPix: { collaboratorId, pixType, pixKey },
          user
        })
      });
    }
  } catch (_) {}

  // 3. Fallback Turso
  try {
    await updatePixInTursoDb(collaboratorId, pixType, pixKey, user);
  } catch (_) {}

  // 4. Persistência secundária não-bloqueante no Firestore caso configurado
  try {
    const payload = { pixType, pixKey, updatedAt: new Date().toISOString() };
    if (typeof (db as any).collection === 'function') {
      await (db as any).collection('horas_extras_colaboradores').doc(collaboratorId).set(payload, { merge: true });
    } else {
      const colabRef = doc(db, 'horas_extras_colaboradores', collaboratorId);
      await setDoc(colabRef, payload, { merge: true });
    }
  } catch (err) {
    // Erros do Firestore nunca bloqueiam o fluxo
    console.warn('[RDV] Aviso não-bloqueante na persistência secundária Firestore:', err);
  }
}

// Aliases de compatibilidade para evitar quebras em chamadas legadas:
export const syncRdvToFirestore = syncRdvToTurso;
export const deleteRdvFromFirestore = deleteRdvFromTursoService;
export const syncRdvRecordToFirestore = syncRdvToTurso;
export const deleteRdvRecordFromFirestore = deleteRdvFromTursoService;
export const updateCollaboratorPixInFirestore = updateCollaboratorPixInTursoService;
export const syncRdvRecordToTurso = syncRdvToTurso;
export const deleteRdvRecordFromTurso = deleteRdvFromTursoService;
export const updateCollaboratorPixInTurso = updateCollaboratorPixInTursoService;
export const fetchRdvsFromTurso = fetchRdvsFromRemote;
export const fetchRdvLogs = fetchRdvLogsFromTurso;
export const fetchRdvSugestoes = fetchRdvSugestoesFromTurso;

// ---------------------------------------------------------------------------
// CONTROLE DE AUTORIZAÇÃO ADMINISTRATIVA PARA STATUS FINANCEIRO
// ---------------------------------------------------------------------------

export function isUserAuthorizedForPayment(currentUser: any): boolean {
  return canValidateRdvPayment(currentUser);
}

// ---------------------------------------------------------------------------
// FILTRAGEM DINÂMICA (FONTE ÚNICA DA VERDADE)
// ---------------------------------------------------------------------------

export function filterRdvRecords(records: RdvRecord[], filters: RdvFilterState): RdvRecord[] {
  const hojeStr = getLocalDateStr();
  const agora = new Date();

  // Cálculo dos limites do mês atual
  const anoAtual = agora.getFullYear();
  const mesAtual = String(agora.getMonth() + 1).padStart(2, '0');
  const inicioMesStr = `${anoAtual}-${mesAtual}-01`;
  const fimMesDate = new Date(anoAtual, agora.getMonth() + 1, 0);
  const fimMesStr = getLocalDateStr(fimMesDate);

  // Cálculo dos limites da semana atual (segunda a domingo)
  const diaSemana = agora.getDay();
  const diffSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
  const dataSegunda = new Date(agora);
  dataSegunda.setDate(agora.getDate() + diffSegunda);
  const inicioSemanaStr = getLocalDateStr(dataSegunda);
  const dataDomingo = new Date(dataSegunda);
  dataDomingo.setDate(dataSegunda.getDate() + 6);
  const fimSemanaStr = getLocalDateStr(dataDomingo);

  return records.filter(r => {
    const rawDate = r.date || (r.createdAt ? String(r.createdAt).split('T')[0] : '');
    const rDate = normalizeRdvDate(rawDate);

    // 1. Filtro de Período (Quando 'all' ou 'ALL', mantém 100% dos lançamentos históricos)
    if (filters.period && filters.period !== 'all' && (filters.period as any) !== 'ALL') {
      if (filters.period === 'today') {
        if (rDate !== hojeStr) return false;
      } else if (filters.period === 'week') {
        if (rDate < inicioSemanaStr || rDate > fimSemanaStr) return false;
      } else if (filters.period === 'month') {
        if (rDate < inicioMesStr || rDate > fimMesStr) return false;
      } else if (filters.period === 'custom') {
        if (filters.startDate && rDate < normalizeRdvDate(filters.startDate)) return false;
        if (filters.endDate && rDate > normalizeRdvDate(filters.endDate)) return false;
      }
    }

    // 2. Filtro de Colaborador
    if (filters.collaboratorId && filters.collaboratorId !== 'ALL') {
      if (r.collaboratorId !== filters.collaboratorId && r.collaboratorName !== filters.collaboratorId) {
        return false;
      }
    }

    // 3. Filtro de Veículo
    if (filters.vehicle && filters.vehicle !== 'ALL') {
      if (r.vehicle !== filters.vehicle && r.vehicleType !== filters.vehicle) return false;
    }

    // 4. Filtro de Status Financeiro
    if (filters.paymentStatus && filters.paymentStatus !== 'ALL') {
      if (r.paymentStatus !== filters.paymentStatus) return false;
    }

    // 5. Termo de Busca
    if (filters.searchTerm && filters.searchTerm.trim()) {
      const term = filters.searchTerm.toLowerCase().trim();
      const matchNum = r.numRdv?.toLowerCase().includes(term);
      const matchColab = r.collaboratorName?.toLowerCase().includes(term);
      const matchDest = r.destination?.toLowerCase().includes(term);
      const matchVeiculo = r.vehicle?.toLowerCase().includes(term);
      const matchMotivo = r.reason?.toLowerCase().includes(term);
      const matchObs = r.notes?.toLowerCase().includes(term);
      if (!matchNum && !matchColab && !matchDest && !matchVeiculo && !matchMotivo && !matchObs) {
        return false;
      }
    }

    return true;
  });
}

// ---------------------------------------------------------------------------
// CÁLCULO DE MÉTRICAS CONSOLIDADAS (DASHBOARD)
// ---------------------------------------------------------------------------

export function calculateRdvMetrics(filteredRecords: RdvRecord[]): RdvDashboardMetrics {
  let totalDistanceKm = 0;
  let pendingCount = 0;
  let pendingDistanceKm = 0;
  let paidCount = 0;
  let paidDistanceKm = 0;

  const colabMap = new Map<string, { collaboratorId: string; collaboratorName: string; tripsCount: number; totalKm: number }>();
  const vehicleMap = new Map<string, { vehicle: string; tripsCount: number; totalKm: number }>();
  const reasonMap = new Map<string, { reason: string; tripsCount: number; totalKm: number }>();

  filteredRecords.forEach(r => {
    const km = typeof r.distanceKm === 'number' && !isNaN(r.distanceKm) && r.distanceKm > 0 ? r.distanceKm : 0;
    totalDistanceKm += km;

    if (r.paymentStatus === 'PAID') {
      paidCount++;
      paidDistanceKm += km;
    } else {
      pendingCount++;
      pendingDistanceKm += km;
    }

    // Agrupamento por Colaborador
    const colabKey = r.collaboratorId || r.collaboratorName || 'Não identificado';
    const colabNome = r.collaboratorName || 'Não identificado';
    const cCurr = colabMap.get(colabKey) || { collaboratorId: colabKey, collaboratorName: colabNome, tripsCount: 0, totalKm: 0 };
    cCurr.tripsCount++;
    cCurr.totalKm += km;
    colabMap.set(colabKey, cCurr);

    // Agrupamento por Veículo
    const vKey = r.vehicleType || r.vehicle?.trim() || 'Carro';
    const vCurr = vehicleMap.get(vKey) || { vehicle: vKey, tripsCount: 0, totalKm: 0 };
    vCurr.tripsCount++;
    vCurr.totalKm += km;
    vehicleMap.set(vKey, vCurr);

    // Agrupamento por Motivo
    const rKey = r.reason?.trim() || 'Outro';
    const rCurr = reasonMap.get(rKey) || { reason: rKey, tripsCount: 0, totalKm: 0 };
    rCurr.tripsCount++;
    rCurr.totalKm += km;
    reasonMap.set(rKey, rCurr);
  });

  const byCollaborator = Array.from(colabMap.values()).sort((a, b) => b.totalKm - a.totalKm);
  const byVehicle = Array.from(vehicleMap.values()).sort((a, b) => b.totalKm - a.totalKm);
  const byReason = Array.from(reasonMap.values()).sort((a, b) => b.tripsCount - a.tripsCount);

  return {
    totalTrips: filteredRecords.length,
    totalDistanceKm,
    pendingCount,
    pendingDistanceKm,
    paidCount,
    paidDistanceKm,
    distinctCollaborators: colabMap.size,
    distinctVehicles: vehicleMap.size,
    byCollaborator,
    byVehicle,
    byReason
  };
}

/**
 * Ordenação determinística decrescente (mais novos primeiro).
 */
export function sortRdvRecordsDesc(records: RdvRecord[]): RdvRecord[] {
  return [...records].sort((a, b) => {
    // 1. Data do deslocamento normalizada
    const dateA = normalizeRdvDate(a.date || a.createdAt);
    const dateB = normalizeRdvDate(b.date || b.createdAt);
    if (dateA !== dateB) {
      return dateB.localeCompare(dateA);
    }
    // 2. Data de criação ISO
    const cA = a.createdAt || '';
    const cB = b.createdAt || '';
    if (cA !== cB) {
      return cB.localeCompare(cA);
    }
    // 3. Código desc
    return (b.numRdv || '').localeCompare(a.numRdv || '');
  });
}

// ---------------------------------------------------------------------------
// ALIASES DE COMPATIBILIDADE E ATUALIZAÇÃO DE PIX
// ---------------------------------------------------------------------------

export const loadLocalRdvRecords = loadStoredRdvRecords;
export const saveLocalRdvRecords = saveStoredRdvRecords;
export const loadLocalRdvLogs = loadStoredRdvLogs;
export const saveLocalRdvLogs = saveStoredRdvLogs;
export const loadLocalRdvSugestoes = loadStoredRdvSugestoes;
export const saveLocalRdvSugestoes = saveStoredRdvSugestoes;

export async function appendRdvLog(params: {
  user: string;
  action: string;
  description: string;
  rdvId?: string;
  numRdv?: string;
}): Promise<RdvLogItem> {
  return addRdvLog(params.action, params.description, params.user, params.rdvId ? ({ id: params.rdvId, numRdv: params.numRdv } as any) : undefined);
}

export async function syncRdvSugestaoToFirestore(sugestao: RdvSugestaoItem): Promise<void> {
  // 1. Tenta API Vercel
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_sugestao', sugestao })
      });
    }
  } catch (_) {}

  // 2. Fallback direto Turso
  try {
    await saveRdvSugestaoToTurso(sugestao);
  } catch (_) {}

  // 3. Fallback secundário seguro
  try {
    const clean = sanitizeForFirestore(sugestao);
    if (typeof (db as any).collection === 'function') {
      await (db as any).collection(FIRESTORE_COLLECTION_SUGESTOES).doc(sugestao.id).set(clean, { merge: true });
    } else {
      const docRef = doc(db, FIRESTORE_COLLECTION_SUGESTOES, sugestao.id);
      await setDoc(docRef, clean, { merge: true });
    }
  } catch (_) {}
}

export async function deleteRdvSugestaoFromFirestore(sugestaoId: string): Promise<void> {
  // 1. Tenta API Vercel
  try {
    if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
      await fetch('/api/rdv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_sugestao', id: sugestaoId })
      });
    }
  } catch (_) {}

  // 2. Fallback direto Turso
  try {
    await deleteRdvSugestaoFromTurso(sugestaoId);
  } catch (_) {}

  // 3. Fallback secundário
  try {
    if (typeof (db as any).collection === 'function') {
      await (db as any).collection(FIRESTORE_COLLECTION_SUGESTOES).doc(sugestaoId).delete();
    } else {
      const docRef = doc(db, FIRESTORE_COLLECTION_SUGESTOES, sugestaoId);
      await deleteDoc(docRef);
    }
  } catch (_) {}
}



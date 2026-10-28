// src/components/rdv/services/rdvService.ts
// Camada de Dados, Persistência e Regras de Negócio do Módulo RDV (Relatório de Viagem)

import { 
  RdvRecord, 
  RdvFilterState, 
  RdvLogItem, 
  RdvSugestaoItem, 
  RdvDashboardMetrics, 
  RdvPaymentStatus 
} from '../types/rdv';
import { db } from '../../../services/firebaseConfig';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';

export const STORAGE_KEY_RDV_RECORDS = 'talos_rdv_records_v1';
export const STORAGE_KEY_RDV_LOGS = 'talos_rdv_logs_v1';
export const STORAGE_KEY_RDV_SUGESTOES = 'talos_rdv_sugestoes_v1';

const FIRESTORE_COLLECTION_RDV = 'rdv_records';
const FIRESTORE_COLLECTION_LOGS = 'rdv_logs';
const FIRESTORE_COLLECTION_SUGESTOES = 'rdv_sugestoes';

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
  const clean = dateStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Gera o próximo número de registro oficial sequencial no formato RDV-YYYY-XXX.
 */
export function generateNextNumRdv(existingRecords: RdvRecord[]): string {
  const year = new Date().getFullYear();
  const prefix = `RDV-${year}-`;
  let maxSeq = 0;

  existingRecords.forEach(r => {
    if (r.numRdv && r.numRdv.startsWith(prefix)) {
      const seqStr = r.numRdv.replace(prefix, '');
      const num = parseInt(seqStr, 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  });

  const nextSeq = maxSeq + 1;
  return `${prefix}${String(nextSeq).padStart(3, '0')}`;
}

// ---------------------------------------------------------------------------
// PERSISTÊNCIA LOCAL (LOCALSTORAGE)
// ---------------------------------------------------------------------------

export function loadStoredRdvRecords(): RdvRecord[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_RDV_RECORDS) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredRdvRecords(records: RdvRecord[]): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_RDV_RECORDS, JSON.stringify(records));
    }
  } catch (_) {}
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

  // Sincroniza log no Firestore em segundo plano (resiliente)
  try {
    const logDoc = doc(db, FIRESTORE_COLLECTION_LOGS, newLog.id);
    setDoc(logDoc, newLog).catch(() => {});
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
// SINCRONIZAÇÃO FIRESTORE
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

export async function syncRdvToFirestore(record: RdvRecord): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION_RDV, record.id);
    const sanitized = sanitizeForFirestore(record);
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true };
  } catch (err: any) {
    console.warn(`[RDV] Erro na sincronização remota do registro ${record.numRdv}:`, err?.message || err);
    return { success: false, error: err?.message || 'Falha de conexão com o servidor.' };
  }
}

export async function deleteRdvFromFirestore(recordId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION_RDV, recordId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (err: any) {
    console.warn(`[RDV] Erro ao excluir registro remoto ${recordId}:`, err?.message || err);
    return { success: false, error: err?.message || 'Falha ao excluir no servidor.' };
  }
}

// ---------------------------------------------------------------------------
// CONTROLE DE AUTORIZAÇÃO ADMINISTRATIVA PARA STATUS FINANCEIRO
// ---------------------------------------------------------------------------

/**
 * Validação rigorosa: Apenas administradores do sistema têm permissão
 * para alterar o status financeiro de uma viagem (Pendente -> Pago e vice-versa).
 */
export function isUserAuthorizedForPayment(currentUser: any): boolean {
  if (!currentUser) return false;
  const role = (currentUser.role || '').toLowerCase().trim();
  const email = (currentUser.email || '').toLowerCase().trim();
  const username = (currentUser.username || '').toLowerCase().trim();

  // Perfis administrativos globais
  if (
    role === 'admin' || 
    role === 'administrador' || 
    role === 'adm' || 
    role.includes('admin') || 
    role.includes('master') ||
    currentUser.isMaster === true
  ) {
    return true;
  }

  // Permissoes explicitas de pagamento, governanca ou financeiro
  if (currentUser.canAuthorizePayment === true || currentUser.governanceAuthorized === true) {
    return true;
  }
  if (currentUser.rdvAccess?.financeiro === true || currentUser.rdvAccess?.admin === true) {
    return true;
  }

  // Administradores de governanca homologados
  if (
    email === 'wilian@capricornio.com.br' || 
    email === 'wilian@capricorniocoffees.com.br' ||
    email.startsWith('wilianjcr@') ||
    username === 'wilianjcr' ||
    username.includes('wilian')
  ) {
    return true;
  }

  // Permissao tecnica explicita em RBAC caso atribuida na Gestao de Usuarios
  if (currentUser.permissions?.['rdv'] && Array.isArray(currentUser.permissions['rdv'])) {
    if (currentUser.permissions['rdv'].includes('payment') || currentUser.permissions['rdv'].includes('validate') || currentUser.permissions['rdv'].includes('admin')) {
      return true;
    }
  }

  return false;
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
  const fimMesStr = new Date(anoAtual, agora.getMonth() + 1, 0).toISOString().split('T')[0];

  // Cálculo dos limites da semana atual (segunda a domingo)
  const diaSemana = agora.getDay(); // 0 = domingo, 1 = segunda, ...
  const diffSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
  const dataSegunda = new Date(agora);
  dataSegunda.setDate(agora.getDate() + diffSegunda);
  const inicioSemanaStr = getLocalDateStr(dataSegunda);
  const dataDomingo = new Date(dataSegunda);
  dataDomingo.setDate(dataSegunda.getDate() + 6);
  const fimSemanaStr = getLocalDateStr(dataDomingo);

  return records.filter(r => {
    // 1. Filtro de Período
    if (filters.period === 'today') {
      if (r.date !== hojeStr) return false;
    } else if (filters.period === 'week') {
      if (r.date < inicioSemanaStr || r.date > fimSemanaStr) return false;
    } else if (filters.period === 'month') {
      if (r.date < inicioMesStr || r.date > fimMesStr) return false;
    } else if (filters.period === 'custom') {
      if (filters.startDate && r.date < filters.startDate) return false;
      if (filters.endDate && r.date > filters.endDate) return false;
    }

    // 2. Filtro de Colaborador
    if (filters.collaboratorId && filters.collaboratorId !== 'ALL') {
      if (r.collaboratorId !== filters.collaboratorId && r.collaboratorName !== filters.collaboratorId) {
        return false;
      }
    }

    // 3. Filtro de Veículo
    if (filters.vehicle && filters.vehicle !== 'ALL') {
      if (r.vehicle !== filters.vehicle) return false;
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
    const vKey = r.vehicle?.trim() || 'Não especificado';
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


// ===========================================================================
// ALIASES E AUXILIARES DE PERSISTÊNCIA COMPATÍVEIS
// ===========================================================================

export const loadLocalRdvRecords = loadStoredRdvRecords;
export const saveLocalRdvRecords = saveStoredRdvRecords;
export const loadLocalRdvLogs = loadStoredRdvLogs;
export const saveLocalRdvLogs = saveStoredRdvLogs;
export const loadLocalRdvSugestoes = loadStoredRdvSugestoes;
export const saveLocalRdvSugestoes = saveStoredRdvSugestoes;
export const syncRdvRecordToFirestore = syncRdvToFirestore;
export const deleteRdvRecordFromFirestore = deleteRdvFromFirestore;

export async function appendRdvLog(item: {
  user: string;
  action: string;
  description: string;
  rdvId?: string;
  numRdv?: string;
}): Promise<RdvLogItem> {
  const newLog: RdvLogItem = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    user: item.user || 'Sistema',
    action: item.action,
    description: item.description,
    rdvId: item.rdvId,
    numRdv: item.numRdv
  };

  const logs = loadStoredRdvLogs();
  const updated = [newLog, ...logs].slice(0, 500);
  saveStoredRdvLogs(updated);

  try {
    const logDoc = doc(db, FIRESTORE_COLLECTION_LOGS, newLog.id);
    await setDoc(logDoc, newLog);
  } catch (_) {}

  return newLog;
}

export async function syncRdvSugestaoToFirestore(sugestao: RdvSugestaoItem): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION_SUGESTOES, sugestao.id);
    const sanitized = sanitizeForFirestore(sugestao);
    await setDoc(docRef, sanitized, { merge: true });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function deleteRdvSugestaoFromFirestore(sugestaoId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION_SUGESTOES, sugestaoId);
    await deleteDoc(docRef);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

export async function updateCollaboratorPixInFirestore(
  collaboratorId: string,
  pixType: string,
  pixKey: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const docRef = doc(db, 'horas_extras_colaboradores', collaboratorId);
    await setDoc(docRef, { pixType, pixKey }, { merge: true });
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

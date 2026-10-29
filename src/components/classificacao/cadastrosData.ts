// src/components/classificacao/cadastrosData.ts
// Gerenciamento e sincronização em tempo real de Cadastros Mestres da Fila de Maquinação e Rebenefício
// Persistência no Cloud Firestore (coleção rebeneficio_cadastros) com cache local resiliente

import { db } from '../../services/firebaseConfig';
import { systemSyncService } from '../../services/systemSyncService';

export interface ItemCadastroFila {
  id: string;
  nome: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

export const DEPOSITANTES_PADRAO_INICIAIS: ItemCadastroFila[] = [
  { id: 'dep-1', nome: 'EISA', ativo: true },
  { id: 'dep-2', nome: 'CAPRICORNIO', ativo: true },
  { id: 'dep-3', nome: 'COOXUPE', ativo: true },
  { id: 'dep-4', nome: 'MINASUL', ativo: true },
  { id: 'dep-5', nome: 'COCAPEC', ativo: true },
  { id: 'dep-6', nome: 'EXPOCACER', ativo: true }
];

export const ASPECTOS_PADRAO_INICIAIS: ItemCadastroFila[] = [
  { id: 'asp-1', nome: 'Bom', ativo: true },
  { id: 'asp-2', nome: 'Peliculado', ativo: true },
  { id: 'asp-3', nome: 'Barrento', ativo: true },
  { id: 'asp-4', nome: 'Regular', ativo: true },
  { id: 'asp-5', nome: 'Verde', ativo: true }
];

export const STORAGE_KEY_DEPOSITANTES = 'capri_rebeneficio_cad_depositantes_v1';
export const STORAGE_KEY_ASPECTOS = 'capri_rebeneficio_cad_aspectos_v1';

export function loadStoredDepositantes(): ItemCadastroFila[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEPOSITANTES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return DEPOSITANTES_PADRAO_INICIAIS;
}

export async function saveStoredDepositantes(items: ItemCadastroFila[]): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY_DEPOSITANTES, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('capri_depositantes_updated', { detail: items }));
  } catch (_) {}

  // Persistência remota em tempo real no Cloud Firestore
  try {
    await db.collection('rebeneficio_cadastros').doc('depositantes').set({
      items,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    
    // Propagação via canal de sincronização
    systemSyncService.publishSystemUpdate('CADASTROS', 'depositantes', items).catch(() => {});
  } catch (err) {
    console.warn('[cadastrosData] Falha ao persistir depositantes no Firestore:', err);
  }
}

export function loadStoredAspectos(): ItemCadastroFila[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ASPECTOS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Preserva histórico antigo, mas desativa opções obsoletas como Chocho e Rendido para novos lançamentos
        return parsed.map(item => {
          const u = (item.nome || '').trim().toUpperCase();
          if (u === 'CHOCHO' || u === 'RENDIDO') {
            return { ...item, ativo: false };
          }
          return item;
        });
      }
    }
  } catch (_) {}
  return ASPECTOS_PADRAO_INICIAIS;
}

export async function saveStoredAspectos(items: ItemCadastroFila[]): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY_ASPECTOS, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('capri_aspectos_updated', { detail: items }));
  } catch (_) {}

  // Persistência remota em tempo real no Cloud Firestore
  try {
    await db.collection('rebeneficio_cadastros').doc('aspectos').set({
      items,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // Propagação via canal de sincronização
    systemSyncService.publishSystemUpdate('CADASTROS', 'aspectos', items).catch(() => {});
  } catch (err) {
    console.warn('[cadastrosData] Falha ao persistir aspectos no Firestore:', err);
  }
}

/**
 * Assina atualizações em tempo real para Depositantes ou Aspectos via Firestore e BroadcastChannel
 */
export function subscribeCadastros(
  tipo: 'depositantes' | 'aspectos',
  callback: (items: ItemCadastroFila[]) => void
): () => void {
  const storageKey = tipo === 'depositantes' ? STORAGE_KEY_DEPOSITANTES : STORAGE_KEY_ASPECTOS;
  const eventName = tipo === 'depositantes' ? 'capri_depositantes_updated' : 'capri_aspectos_updated';
  const defaultItems = tipo === 'depositantes' ? DEPOSITANTES_PADRAO_INICIAIS : ASPECTOS_PADRAO_INICIAIS;

  // 1. Notifica imediatamente com cache local
  const currentLocal = tipo === 'depositantes' ? loadStoredDepositantes() : loadStoredAspectos();
  callback(currentLocal);

  // 2. Ouvinte de eventos no DOM da mesma janela
  const handleLocalEvent = (e: any) => {
    if (e && e.detail && Array.isArray(e.detail)) {
      callback(e.detail);
    }
  };
  window.addEventListener(eventName, handleLocalEvent);

  // 3. Ouvinte Firestore em tempo real
  let unsubFirestore: (() => void) | null = null;
  try {
    unsubFirestore = db.collection('rebeneficio_cadastros').doc(tipo).onSnapshot((snap) => {
      if (snap.exists) {
        const data = snap.data();
        if (data && Array.isArray(data.items) && data.items.length > 0) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.items));
          } catch (_) {}
          callback(data.items);
        }
      } else {
        // Se ainda não existir no Firestore, realiza seed inicial suave com os itens do storage local
        db.collection('rebeneficio_cadastros').doc(tipo).set({
          items: currentLocal.length > 0 ? currentLocal : defaultItems,
          updatedAt: new Date().toISOString()
        }, { merge: true }).catch(() => {});
      }
    }, (err) => {
      console.warn(`[cadastrosData] Listener Firestore offline para ${tipo}:`, err?.message || err);
    });
  } catch (err) {
    console.warn(`[cadastrosData] Erro ao iniciar listener Firestore para ${tipo}:`, err);
  }

  // 4. Ouvinte do systemSyncService
  const unsubSync = systemSyncService.subscribe((msg) => {
    if (msg.type === 'CADASTROS' && (msg.scope === tipo || msg.scope === 'all')) {
      if (msg.payload && Array.isArray(msg.payload)) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(msg.payload));
        } catch (_) {}
        callback(msg.payload);
      }
    }
  });

  return () => {
    window.removeEventListener(eventName, handleLocalEvent);
    if (unsubFirestore) {
      unsubFirestore();
    }
    unsubSync();
  };
}

import { View } from '../types';
import { 
  fetchItensEmRevisaoFromTurso,
  saveItemEmRevisaoToTurso,
  deleteItemEmRevisaoFromTurso
} from './tursoService';

export interface ItemEmRevisao {
  id: string; // ex: 'rev-classificacao_fila'
  viewKey: View;
  label: string;
  origem: string; // 'Favoritos' | 'Operações Armazém' | 'Gestão' | etc.
  enviadoPor: string; // 'Wilianjcr'
  dataEnvio: string; // ISO 8601
  status: 'EM_REVISAO' | 'CONCLUIDO';
  observacoes?: string;
  metadata?: Record<string, any>;
}

const STORAGE_KEY = 'talos_itens_em_revisao_wilianjcr_v1';

/**
 * Validação rigorosa de identidade exclusiva: Somente Wilianjcr tem acesso à revisão.
 */
export function isUserWilianjcr(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  if (typeof userOrIdent === 'string') {
    const clean = userOrIdent.toLowerCase().trim();
    return clean === 'wilianjcr' || clean.startsWith('wilianjcr@');
  }
  const username = (userOrIdent.username || '').toLowerCase().trim();
  const email = (userOrIdent.email || '').toLowerCase().trim();
  return username === 'wilianjcr' || email.startsWith('wilianjcr@');
}

/**
 * Carrega a lista de itens em revisão a partir do cache local imediato
 */
export function getStoredItensEmRevisao(): ItemEmRevisao[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Salva a lista no cache local
 */
export function setStoredItensEmRevisao(itens: ItemEmRevisao[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(itens));
    window.dispatchEvent(new CustomEvent('talos_revisao_updated', { detail: itens }));
  } catch {}
}

/**
 * Sincroniza e busca itens em revisão diretamente do Turso Cloud DB
 */
export async function syncItensEmRevisao(userIdent: string): Promise<ItemEmRevisao[]> {
  if (!isUserWilianjcr(userIdent)) {
    return [];
  }

  try {
    const cloudData = await fetchItensEmRevisaoFromTurso(userIdent);
    if (cloudData && Array.isArray(cloudData)) {
      setStoredItensEmRevisao(cloudData);
      return cloudData;
    }
  } catch (err) {
    console.warn('[RevisaoService] Erro ao sincronizar com Turso:', err);
  }

  return getStoredItensEmRevisao();
}

/**
 * Move um item para "Em Revisão" (sem duplicações, preservando todos os dados)
 */
export async function moverParaRevisao(
  viewKey: View,
  label: string,
  origem: string,
  userIdent: string
): Promise<ItemEmRevisao[]> {
  if (!isUserWilianjcr(userIdent)) {
    throw new Error('Acesso negado: Somente o usuário Wilianjcr pode mover itens para revisão.');
  }

  const current = getStoredItensEmRevisao();
  const id = `rev-${viewKey}`;

  // Se já existir, não duplica
  const filtered = current.filter(item => item.id !== id && item.viewKey !== viewKey);

  const novoItem: ItemEmRevisao = {
    id,
    viewKey,
    label,
    origem,
    enviadoPor: 'Wilianjcr',
    dataEnvio: new Date().toISOString(),
    status: 'EM_REVISAO'
  };

  const updated = [novoItem, ...filtered];
  setStoredItensEmRevisao(updated);

  // Persiste no Turso DB de forma assíncrona
  saveItemEmRevisaoToTurso(novoItem, userIdent).catch(err => {
    console.warn('[RevisaoService] Erro ao salvar no Turso:', err);
  });

  return updated;
}

/**
 * Restaura um item de "Em Revisão" devolvendo-o para sua localização original
 */
export async function restaurarDaRevisao(
  idOrViewKey: string,
  userIdent: string
): Promise<ItemEmRevisao[]> {
  if (!isUserWilianjcr(userIdent)) {
    throw new Error('Acesso negado: Somente o usuário Wilianjcr pode restaurar itens.');
  }

  const current = getStoredItensEmRevisao();
  const target = current.find(item => item.id === idOrViewKey || item.viewKey === idOrViewKey);
  const updated = current.filter(item => item.id !== idOrViewKey && item.viewKey !== idOrViewKey);

  setStoredItensEmRevisao(updated);

  if (target) {
    deleteItemEmRevisaoFromTurso(target.id, userIdent).catch(err => {
      console.warn('[RevisaoService] Erro ao excluir do Turso:', err);
    });
  }

  return updated;
}

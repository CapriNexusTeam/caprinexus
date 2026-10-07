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

const SHARED_STORAGE_KEY = 'talos_itens_em_revisao_shared_v1';
const LEGACY_STORAGE_KEY = 'talos_itens_em_revisao_wilianjcr_v1';

export interface RevisorInfo {
  initial: 'W' | 'P';
  nome: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  glowColor: string;
}

/**
 * Validação rigorosa de identidade exclusiva: Wilianjcr e Pedro Silvério têm acesso exclusivo à revisão.
 */
export function isUserAuthorizedForRevisao(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  let clean = '';
  if (typeof userOrIdent === 'string') {
    clean = userOrIdent.toLowerCase().trim();
  } else {
    const username = (userOrIdent.username || '').toLowerCase().trim();
    const email = (userOrIdent.email || '').toLowerCase().trim();
    clean = username || email;
  }

  // 1. Wilian JCR (Administrador Master)
  if (
    clean === 'wilianjcr' ||
    clean === 'wilian' ||
    clean.startsWith('wilianjcr@') ||
    clean.startsWith('wilian@')
  ) {
    return true;
  }

  // 2. Pedro Silvério (Administrador com Função de Revisão Homologada)
  if (
    clean === 'pedro.silverio' ||
    clean === 'pedro.silvério' ||
    clean.startsWith('pedro.silverio@') ||
    clean.startsWith('pedro.silvério@') ||
    clean.includes('pedro.silverio') ||
    clean.includes('pedro.silvério')
  ) {
    return true;
  }

  return false;
}

/**
 * Mantido para retrocompatibilidade com código existente
 */
export function isUserWilianjcr(userOrIdent?: any): boolean {
  return isUserAuthorizedForRevisao(userOrIdent);
}

/**
 * Retorna as informações visuais e marca d'água do revisor responsável ('W' ou 'P')
 */
export function getRevisorInfo(enviadoPorOrUser?: string): RevisorInfo {
  const clean = (enviadoPorOrUser || '').toLowerCase().trim();
  const isPedro = clean.includes('pedro') || clean.includes('silverio') || clean.includes('silvério');

  if (isPedro) {
    return {
      initial: 'P',
      nome: 'Pedro Silvério',
      badgeBg: 'bg-sky-500/15 dark:bg-sky-500/25',
      badgeText: 'text-sky-700 dark:text-sky-300',
      badgeBorder: 'border-sky-500/35 dark:border-sky-500/50',
      glowColor: 'rgba(14, 165, 233, 0.4)'
    };
  }

  return {
    initial: 'W',
    nome: 'Wilian JCR',
    badgeBg: 'bg-amber-500/15 dark:bg-amber-500/25',
    badgeText: 'text-amber-700 dark:text-amber-300',
    badgeBorder: 'border-amber-500/35 dark:border-amber-500/50',
    glowColor: 'rgba(245, 158, 11, 0.4)'
  };
}

/**
 * Identifica o nome oficial do administrador para registro no histórico
 */
export function resolveRevisorName(userIdent?: string): string {
  const clean = (userIdent || '').toLowerCase().trim();
  if (clean.includes('pedro') || clean.includes('silverio') || clean.includes('silvério')) {
    return 'Pedro Silvério';
  }
  return 'Wilian JCR';
}

/**
 * Carrega a lista de itens em revisão a partir do cache local compartilhado imediato
 */
export function getStoredItensEmRevisao(): ItemEmRevisao[] {
  if (typeof window === 'undefined') return [];
  try {
    const rawShared = localStorage.getItem(SHARED_STORAGE_KEY);
    if (rawShared) {
      const parsed = JSON.parse(rawShared);
      if (Array.isArray(parsed)) return parsed;
    }

    // Fallback para migração dos dados legados locais de Wilianjcr
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        localStorage.setItem(SHARED_STORAGE_KEY, JSON.stringify(parsedLegacy));
        return parsedLegacy;
      }
    }
  } catch {}
  return [];
}

/**
 * Salva a lista no cache local compartilhado
 */
export function setStoredItensEmRevisao(itens: ItemEmRevisao[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(itens);
    localStorage.setItem(SHARED_STORAGE_KEY, serialized);
    localStorage.setItem(LEGACY_STORAGE_KEY, serialized); // sincronia retroativa
    window.dispatchEvent(new CustomEvent('talos_revisao_updated', { detail: itens }));
  } catch {}
}

/**
 * Sincroniza e busca itens em revisão diretamente do Turso Cloud DB (compartilhado entre Wilian e Pedro)
 */
export async function syncItensEmRevisao(userIdent: string): Promise<ItemEmRevisao[]> {
  if (!isUserAuthorizedForRevisao(userIdent)) {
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
 * Move um item para "Em Revisão" (sem duplicações, preservando todos os dados e atribuindo o revisor atuante)
 */
export async function moverParaRevisao(
  viewKey: View,
  label: string,
  origem: string,
  userIdent: string
): Promise<ItemEmRevisao[]> {
  if (!isUserAuthorizedForRevisao(userIdent)) {
    throw new Error('Acesso negado: Somente administradores autorizados (Wilian JCR / Pedro Silvério) podem mover itens para revisão.');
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
    enviadoPor: resolveRevisorName(userIdent),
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
  if (!isUserAuthorizedForRevisao(userIdent)) {
    throw new Error('Acesso negado: Somente administradores autorizados (Wilian JCR / Pedro Silvério) podem restaurar itens.');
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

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
  enviadoPor: string; // Quem direcionou para revisão
  responsavel?: string; // Colaborador designado para realizar a revisão
  dataEnvio: string; // ISO 8601
  status: 'EM_REVISAO' | 'CONCLUIDO';
  observacoes?: string;
  metadata?: Record<string, any>;
}

const SHARED_STORAGE_KEY = 'talos_itens_em_revisao_shared_v1';
const LEGACY_STORAGE_KEY = 'talos_itens_em_revisao_wilianjcr_v1';

export interface RevisorInfo {
  initial: string;
  nome: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  glowColor: string;
}

export interface RevisorVisualTheme {
  nome: string;
  iniciais: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  avatarBg: string;
  glowColor: string;
  cardBorder: string;
}

const PALETA_CORES = [
  {
    badgeBg: 'bg-amber-500/15 dark:bg-amber-500/25',
    badgeText: 'text-amber-700 dark:text-amber-300',
    badgeBorder: 'border-amber-500/40',
    avatarBg: 'bg-amber-500 text-slate-950 font-black',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    cardBorder: 'border-amber-500/40'
  },
  {
    badgeBg: 'bg-sky-500/15 dark:bg-sky-500/25',
    badgeText: 'text-sky-700 dark:text-sky-300',
    badgeBorder: 'border-sky-500/40',
    avatarBg: 'bg-sky-500 text-slate-950 font-black',
    glowColor: 'rgba(14, 165, 233, 0.4)',
    cardBorder: 'border-sky-500/40'
  },
  {
    badgeBg: 'bg-emerald-500/15 dark:bg-emerald-500/25',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    badgeBorder: 'border-emerald-500/40',
    avatarBg: 'bg-emerald-500 text-slate-950 font-black',
    glowColor: 'rgba(16, 185, 129, 0.4)',
    cardBorder: 'border-emerald-500/40'
  },
  {
    badgeBg: 'bg-purple-500/15 dark:bg-purple-500/25',
    badgeText: 'text-purple-700 dark:text-purple-300',
    badgeBorder: 'border-purple-500/40',
    avatarBg: 'bg-purple-500 text-white font-black',
    glowColor: 'rgba(168, 85, 247, 0.4)',
    cardBorder: 'border-purple-500/40'
  },
  {
    badgeBg: 'bg-rose-500/15 dark:bg-rose-500/25',
    badgeText: 'text-rose-700 dark:text-rose-300',
    badgeBorder: 'border-rose-500/40',
    avatarBg: 'bg-rose-500 text-white font-black',
    glowColor: 'rgba(244, 63, 94, 0.4)',
    cardBorder: 'border-rose-500/40'
  },
  {
    badgeBg: 'bg-teal-500/15 dark:bg-teal-500/25',
    badgeText: 'text-teal-700 dark:text-teal-300',
    badgeBorder: 'border-teal-500/40',
    avatarBg: 'bg-teal-500 text-slate-950 font-black',
    glowColor: 'rgba(20, 184, 166, 0.4)',
    cardBorder: 'border-teal-500/40'
  }
];

/**
 * Retorna as informações visuais e tema de cor para o responsável
 */
export function getRevisorVisualTheme(responsavelNameOrEmail?: string): RevisorVisualTheme {
  const raw = (responsavelNameOrEmail || 'Wilian JCR').trim();
  const clean = raw.toLowerCase();

  if (clean.includes('wilian') || clean.includes('wilianjcr')) {
    return {
      nome: 'Wilian JCR',
      iniciais: 'WJ',
      ...PALETA_CORES[0]
    };
  }
  if (clean.includes('pedro') || clean.includes('silverio') || clean.includes('silvério')) {
    return {
      nome: 'Pedro Silvério',
      iniciais: 'PS',
      ...PALETA_CORES[1]
    };
  }

  // Gera iniciais
  const parts = raw.split(/[\s.@_-]+/).filter(Boolean);
  let iniciais = 'RE';
  if (parts.length >= 2) {
    iniciais = (parts[0][0] + parts[1][0]).toUpperCase();
  } else if (parts.length === 1 && parts[0].length >= 2) {
    iniciais = parts[0].substring(0, 2).toUpperCase();
  } else if (parts.length === 1) {
    iniciais = parts[0][0].toUpperCase();
  }

  // Índice determinístico pela soma de códigos ASCII
  let sum = 0;
  for (let i = 0; i < clean.length; i++) {
    sum += clean.charCodeAt(i);
  }
  const colorIndex = (sum % (PALETA_CORES.length - 2)) + 2;
  const palette = PALETA_CORES[colorIndex] || PALETA_CORES[2];

  return {
    nome: raw,
    iniciais,
    ...palette
  };
}

/**
 * Retorna as informações visuais e marca d'água do revisor responsável (retrocompatível)
 */
export function getRevisorInfo(enviadoPorOrUser?: string): RevisorInfo {
  const theme = getRevisorVisualTheme(enviadoPorOrUser);
  return {
    initial: theme.iniciais,
    nome: theme.nome,
    badgeBg: theme.badgeBg,
    badgeText: theme.badgeText,
    badgeBorder: theme.badgeBorder,
    glowColor: theme.glowColor
  };
}

/**
 * Validação de acesso à revisão: Administradores e usuários configurados na Gestão de Usuários
 */
export function isUserAuthorizedForRevisao(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  
  if (typeof userOrIdent === 'object') {
    // Admin tem acesso total
    if (userOrIdent.role === 'admin') return true;

    // Permissão configurada no módulo "em_revisao"
    if (userOrIdent.permissions && userOrIdent.permissions['em_revisao']) {
      const revPerm = userOrIdent.permissions['em_revisao'];
      if (Array.isArray(revPerm) && (revPerm.includes('view') || revPerm.length > 0)) {
        return true;
      }
    }

    const username = (userOrIdent.username || '').toLowerCase().trim();
    const email = (userOrIdent.email || '').toLowerCase().trim();
    const clean = username || email;

    if (
      clean === 'wilianjcr' || clean === 'wilian' ||
      clean.startsWith('wilianjcr@') || clean.startsWith('wilian@') ||
      clean.includes('pedro.silverio') || clean.includes('pedro.silvério') ||
      clean.includes('psilverio') || clean.includes('silverio') || clean.includes('pedro')
    ) {
      return true;
    }

    return false;
  }

  // Identificador em formato de string
  const clean = String(userOrIdent).toLowerCase().trim();
  if (
    clean === 'wilianjcr' || clean === 'wilian' ||
    clean.startsWith('wilianjcr@') || clean.startsWith('wilian@') ||
    clean.includes('pedro.silverio') || clean.includes('pedro.silvério') ||
    clean.includes('psilverio') || clean.includes('silverio') || clean.includes('pedro') ||
    clean === 'admin'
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
 * Identifica o nome oficial para registro no histórico
 */
export function resolveRevisorName(userIdent?: string): string {
  const clean = (userIdent || '').toLowerCase().trim();
  if (clean.includes('pedro') || clean.includes('silverio') || clean.includes('silvério')) {
    return 'Pedro Silvério';
  }
  if (clean.includes('wilian') || clean.includes('wilianjcr')) {
    return 'Wilian JCR';
  }
  return userIdent || 'Wilian JCR';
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
 * Sincroniza e busca itens em revisão diretamente do Turso Cloud DB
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
 * Move um item para "Em Revisão" com atribuição de responsável escolhido
 */
export async function moverParaRevisao(
  viewKey: View,
  label: string,
  origem: string,
  userIdent: string,
  responsavelEscolhido?: string
): Promise<ItemEmRevisao[]> {
  if (!isUserAuthorizedForRevisao(userIdent)) {
    throw new Error('Acesso negado: Somente administradores ou colaboradores com permissão podem mover itens para revisão.');
  }

  const current = getStoredItensEmRevisao();
  const id = `rev-${viewKey}`;

  // Se já existir, não duplica
  const filtered = current.filter(item => item.id !== id && item.viewKey !== viewKey);

  const responsavelFinal = responsavelEscolhido || resolveRevisorName(userIdent);

  const novoItem: ItemEmRevisao = {
    id,
    viewKey,
    label,
    origem,
    enviadoPor: resolveRevisorName(userIdent),
    responsavel: responsavelFinal,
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
 * Atualiza o colaborador responsável por um item em revisão
 */
export async function alterarResponsavelRevisao(
  idOrViewKey: string,
  novoResponsavel: string,
  userIdent: string
): Promise<ItemEmRevisao[]> {
  if (!isUserAuthorizedForRevisao(userIdent)) {
    throw new Error('Acesso negado: Somente administradores ou colaboradores autorizados podem alterar o responsável.');
  }

  const current = getStoredItensEmRevisao();
  const updated = current.map(item => {
    if (item.id === idOrViewKey || item.viewKey === idOrViewKey) {
      const itemAtualizado: ItemEmRevisao = {
        ...item,
        responsavel: novoResponsavel
      };
      // Atualiza no Turso
      saveItemEmRevisaoToTurso(itemAtualizado, userIdent).catch(() => {});
      return itemAtualizado;
    }
    return item;
  });

  setStoredItensEmRevisao(updated);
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
    throw new Error('Acesso negado: Somente administradores ou colaboradores autorizados podem restaurar itens.');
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

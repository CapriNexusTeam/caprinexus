import { NuvemIdeiaItem } from '../../types';

export type NuvemTab = 'dashboard' | 'banco_ideias' | 'sugestoes' | 'logs';

export const DOCUMENT_CODE = 'DIR_INOV_001';
export const DOCUMENT_REV = 'REV.02';

// Status padronizados da Nuvem de Ideias (Item 19 e 26)
export type IdeiaStatusPadrao = 
  | 'NOVA'
  | 'EM_ANALISE'
  | 'APROVADA'
  | 'EM_IMPLANTACAO'
  | 'IMPLEMENTADA'
  | 'NAO_APROVADA';

export const SETORES_PADRAO: string[] = [
  'Armazém',
  'Rebenefício / Silos',
  'Expedição',
  'Manutenção e Engenharia',
  'Qualidade e Laboratório',
  'Segurança do Trabalho (SESMT)',
  'Administrativo / Geral',
  'Classificação e Prova'
];

export const BENEFICIOS_PADRAO: string[] = [
  'Segurança e Ergonomia',
  'Redução de Custos e Desperdício',
  'Produtividade e Agilidade',
  'Qualidade e Padronização',
  '5S e Organização Visual',
  'Sustentabilidade e Meio Ambiente'
];

export interface StatusConfigItem {
  label: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  cardBg: string;
  cardBorder: string;
  iconColor: string;
}

export const STATUS_CONFIG: Record<string, StatusConfigItem> = {
  NOVA: {
    label: 'Nova',
    badgeBg: 'bg-sky-500/15 dark:bg-sky-500/25',
    badgeText: 'text-sky-700 dark:text-sky-300',
    badgeBorder: 'border-sky-500/30',
    cardBg: 'bg-sky-50 dark:bg-sky-950/20',
    cardBorder: 'border-sky-200 dark:border-sky-800/60',
    iconColor: 'text-sky-600 dark:text-sky-400'
  },
  EM_ANALISE: {
    label: 'Em Análise',
    badgeBg: 'bg-amber-500/15 dark:bg-amber-500/25',
    badgeText: 'text-amber-700 dark:text-amber-300',
    badgeBorder: 'border-amber-500/30',
    cardBg: 'bg-amber-50 dark:bg-amber-950/20',
    cardBorder: 'border-amber-200 dark:border-amber-800/60',
    iconColor: 'text-amber-600 dark:text-amber-400'
  },
  APROVADA: {
    label: 'Aprovada',
    badgeBg: 'bg-indigo-500/15 dark:bg-indigo-500/25',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    badgeBorder: 'border-indigo-500/30',
    cardBg: 'bg-indigo-50 dark:bg-indigo-950/20',
    cardBorder: 'border-indigo-200 dark:border-indigo-800/60',
    iconColor: 'text-indigo-600 dark:text-indigo-400'
  },
  EM_IMPLANTACAO: {
    label: 'Em Implementação',
    badgeBg: 'bg-blue-500/15 dark:bg-blue-500/25',
    badgeText: 'text-blue-700 dark:text-blue-300',
    badgeBorder: 'border-blue-500/30',
    cardBg: 'bg-blue-50 dark:bg-blue-950/20',
    cardBorder: 'border-blue-200 dark:border-blue-800/60',
    iconColor: 'text-blue-600 dark:text-blue-400'
  },
  IMPLEMENTADA: {
    label: 'Implementada',
    badgeBg: 'bg-emerald-500/15 dark:bg-emerald-500/25',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    badgeBorder: 'border-emerald-500/30',
    cardBg: 'bg-emerald-50 dark:bg-emerald-950/20',
    cardBorder: 'border-emerald-200 dark:border-emerald-800/60',
    iconColor: 'text-emerald-600 dark:text-emerald-400'
  },
  // Compatibilidade legada com APLICADA
  APLICADA: {
    label: 'Implementada',
    badgeBg: 'bg-emerald-500/15 dark:bg-emerald-500/25',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    badgeBorder: 'border-emerald-500/30',
    cardBg: 'bg-emerald-50 dark:bg-emerald-950/20',
    cardBorder: 'border-emerald-200 dark:border-emerald-800/60',
    iconColor: 'text-emerald-600 dark:text-emerald-400'
  },
  NAO_APROVADA: {
    label: 'Não Aprovada',
    badgeBg: 'bg-rose-500/15 dark:bg-rose-500/25',
    badgeText: 'text-rose-700 dark:text-rose-300',
    badgeBorder: 'border-rose-500/30',
    cardBg: 'bg-rose-50 dark:bg-rose-950/20',
    cardBorder: 'border-rose-200 dark:border-rose-800/60',
    iconColor: 'text-rose-600 dark:text-rose-400'
  },
  // Compatibilidade legada com RECUSADA
  RECUSADA: {
    label: 'Não Aprovada',
    badgeBg: 'bg-rose-500/15 dark:bg-rose-500/25',
    badgeText: 'text-rose-700 dark:text-rose-300',
    badgeBorder: 'border-rose-500/30',
    cardBg: 'bg-rose-50 dark:bg-rose-950/20',
    cardBorder: 'border-rose-200 dark:border-rose-800/60',
    iconColor: 'text-rose-600 dark:text-rose-400'
  }
};

/** Normaliza status legado (APLICADA -> IMPLEMENTADA, RECUSADA -> NAO_APROVADA) */
export function normalizarStatusIdeia(st?: string): string {
  if (!st) return 'NOVA';
  if (st === 'APLICADA') return 'IMPLEMENTADA';
  if (st === 'RECUSADA') return 'NAO_APROVADA';
  return st;
}

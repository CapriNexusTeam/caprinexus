import { NuvemIdeiaItem, IdeiaStatus, IdeiaSetor, IdeiaBeneficio } from '../../types';

export type NuvemTab = 'dashboard' | 'mural_ideias' | 'nova_ideia';

export const DOCUMENT_CODE = 'DIR_INOV_001';
export const DOCUMENT_REV = 'REV.01';

export const SETORES_DISPONIVEIS: IdeiaSetor[] = [
  'Armazém',
  'Rebenefício / Silos',
  'Expedição',
  'Manutenção & Engenharia',
  'Qualidade & Laboratório',
  'Segurança do Trabalho (SESMT)',
  'Administrativo / Geral'
];

export const BENEFICIOS_DISPONIVEIS: IdeiaBeneficio[] = [
  'Segurança & Ergonomia',
  'Redução de Custos & Desperdício',
  'Produtividade & Agilidade',
  'Qualidade & Padronização',
  '5S & Organização Visual'
];

export const STATUS_CONFIG: Record<IdeiaStatus, { label: string; bg: string; text: string; border: string }> = {
  EM_ANALISE: {
    label: 'Em Análise',
    bg: 'bg-amber-500/10 dark:bg-amber-500/20',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30'
  },
  APLICADA: {
    label: 'Aplicada',
    bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30'
  },
  EM_IMPLANTACAO: {
    label: 'Em Implantação',
    bg: 'bg-blue-500/10 dark:bg-blue-500/20',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30'
  },
  RECUSADA: {
    label: 'Não Aplicada',
    bg: 'bg-rose-500/10 dark:bg-rose-500/20',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30'
  }
};

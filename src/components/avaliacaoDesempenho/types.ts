import { 
  AvaliacaoDesempenhoItem, 
  MetaOperacionalItem, 
  CompetenciaItem, 
  CargoOperacional, 
  DesempenhoClassificacao 
} from '../../types';

export type AvaliacaoTab = 'dashboard' | 'historico' | 'nova_avaliacao' | 'matriz_criterios';

export const DOCUMENT_CODE = 'DIR_RH_045';
export const DOCUMENT_REV = 'REV.02';

export const CARGOS_DISPONIVEIS: CargoOperacional[] = [
  'Empilhadeirista',
  'Operador de Armazém',
  'Conferente',
  'Mecânico / Manutenção',
  'Eletricista de Manutenção',
  'Operações Gerais'
];

export const CLASSIFICACAO_CONFIG: Record<DesempenhoClassificacao, { label: string; bg: string; text: string; border: string; faixa: string }> = {
  'Supera as Expectativas': {
    label: 'Supera as Expectativas',
    bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    faixa: '90 a 100%'
  },
  'Atende Plenamente': {
    label: 'Atende Plenamente',
    bg: 'bg-blue-500/10 dark:bg-blue-500/20',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30',
    faixa: '75 a 89%'
  },
  'Atende Parcialmente': {
    label: 'Atende Parcialmente',
    bg: 'bg-amber-500/10 dark:bg-amber-500/20',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
    faixa: '60 a 74%'
  },
  'Abaixo do Esperado': {
    label: 'Abaixo do Esperado',
    bg: 'bg-rose-500/10 dark:bg-rose-500/20',
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    faixa: '< 60%'
  }
};

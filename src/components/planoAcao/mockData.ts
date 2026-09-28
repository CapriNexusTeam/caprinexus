import {
  PlanoSector,
  PlanoCategory,
  PlanoPriority,
  PlanoStatus,
  ActionItem
} from './types';

export const SECTORS: PlanoSector[] = [
  'Armazém',
  'Recebimento',
  'Rebenefício',
  'Expedição',
  'Embalagem',
  'Manutenção',
  'Produção',
  'Qualidade',
  'Administrativo',
  'Logística',
  'RH',
  'Financeiro',
  'TI',
  'Segurança do Trabalho'
];

export const CATEGORIES: PlanoCategory[] = [
  'Manutenção',
  'Qualidade',
  'Segurança',
  'Infraestrutura',
  'Processo',
  'Treinamento',
  'Equipamento',
  'Outros'
];

export const PRIORITIES: PlanoPriority[] = [
  'Baixa',
  'Média',
  'Alta',
  'Crítica'
];

export const STATUSES: PlanoStatus[] = [
  'Não Iniciado',
  'Em Andamento',
  'Concluído',
  'Atrasado'
];

export const COLLABORATORS: string[] = [];

export const INITIAL_ACTION_ITEMS: ActionItem[] = [];

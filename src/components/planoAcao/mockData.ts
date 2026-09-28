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

export const COLLABORATORS: string[] = [
  'Alessandro',
  'Alexandre',
  'André',
  'Carlos',
  'Claudio',
  'Elis',
  'Filipe',
  'Gabriel',
  'Gustavo',
  'Hulliana',
  'Jaciel',
  'Jéssica',
  'Leandro',
  'Leidiane',
  'Lucas',
  'Luis Henrique',
  'Marcos',
  'Otavio',
  'Paulo Cesar',
  'Paulo Tomé',
  'Sabino',
  'Tania',
  'Valter',
  'Vanderleia',
  'Wesley',
  'Wilian',
  'Filipe/Wilian',
  'Filipe/Marcos/Wilian',
  'Filipe/Gustavo/Wilian'
];

export const DEFAULT_CADASTROS_CONFIG = {
  setores: [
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
  ],
  colaboradores: [...COLLABORATORS],
  categorias: [
    'Manutenção',
    'Qualidade',
    'Segurança',
    'Infraestrutura',
    'Processo',
    'Treinamento',
    'Equipamento',
    'Outros'
  ],
  prioridades: [
    'Baixa',
    'Média',
    'Alta',
    'Crítica'
  ],
  status: [
    'Não Iniciado',
    'Em Andamento',
    'Concluído',
    'Atrasado'
  ]
};

export const INITIAL_ACTION_ITEMS: ActionItem[] = [];

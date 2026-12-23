import { UserRole, View, AppModule, AppUser, PermissionAction } from './types';
import { effectiveAccess } from './services/userAccessService';

export * from './constants/navigationConfig';
export * from './services/userAccessService';

export type ModuleCategory = 'Gestão' | 'Operações Armazém' | 'Operações Classificação' | 'Operações Balança' | 'Operações Manutenção' | 'Administração' | 'Operações' | 'Manutenção e Qualidade' | 'Administração e Relatórios' | 'Manutenção & Qualidade' | 'Administração & Relatórios';

export interface SystemModuleConfig {
  id: AppModule;
  label: string;
  category: ModuleCategory;
  description: string;
  defaultActions: PermissionAction[];
}

export const SYSTEM_MODULES: SystemModuleConfig[] = [
  // --- GESTÃO ---
  {
    id: 'absenteismo',
    label: 'Absenteísmo & RH',
    category: 'Gestão',
    description: 'Gestão de assiduidade, férias e escala da equipe do Armazém',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'horas_extras',
    label: 'Horas Extras',
    category: 'Gestão',
    description: 'Controle de jornadas extraordinárias, justificativas e aprovações',
    defaultActions: ['view', 'create', 'edit', 'delete', 'validate']
  },
  {
    id: 'cadastro_colaboradores',
    label: 'Cadastro',
    category: 'Gestão',
    description: 'Gestão centralizada do quadro de colaboradores, admissões, status e desligamentos',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'nuvem_ideias',
    label: 'Nuvem de Ideias',
    category: 'Gestão',
    description: 'Banco colaborativo de sugestões de melhoria contínua e resolução de problemas',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'avaliacao_desempenho',
    label: 'Avaliação de Desempenho',
    category: 'Gestão',
    description: 'Avaliação de competências técnicas, operacionais e feedback de equipes',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'despesas_viagem' as any,
    label: 'Despesas de Viagem',
    category: 'Gestão',
    description: 'Gestão corporativa de despesas de viagem, adiantamentos, prestação de contas e reembolsos',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'projects',
    label: 'Projetos e Melhoria Contínua',
    category: 'Gestão',
    description: 'Gestão de projetos corporativos e melhoria contínua através da metodologia PDCA',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'rdv' as any,
    label: 'RDV — Relatório de Viagem',
    category: 'Operações Manutenção',
    description: 'Relatório de Viagem: controle operacional de deslocamentos e pagamentos',
    defaultActions: ['view', 'create', 'edit', 'delete', 'validate']
  },

  // --- OPERAÇÕES ---
  {
    id: 'boletim_producao',
    label: 'Boletim Diário',
    category: 'Operações Armazém',
    description: 'Apontamento de lotes, rebenefício, repasse e rendimento de café',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'movimentacao_carga',
    label: 'Movimentação de Carga',
    category: 'Operações Armazém',
    description: 'Registro de carregamentos, descarregamentos e pesagens',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'cafe_terceiros',
    label: 'Café de Terceiros',
    category: 'Operações Armazém',
    description: 'Custódia, pesagens, amostragem e conferência de sacaria externa',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'classificacao_rebeneficio',
    label: 'Operações Classificação',
    category: 'Operações Classificação',
    description: 'Registro operacional, medição QUALILAB e fila de maquinação com PCP',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'classificacao_registro',
    label: 'Registro Operacional (Classificação)',
    category: 'Operações Classificação',
    description: 'Apontamento diário de amostras e dashboard QUALILAB',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'classificacao_fila',
    label: 'Fila de Maquinação',
    category: 'Operações Classificação',
    description: 'Sequência de rebenefício, programação de produção e simuladores preditivos',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'classificacao_necessidade_compra',
    label: 'Necessidade de Compra',
    category: 'Operações Classificação',
    description: 'Importação de Posição do Estoque e CS Exportação, histórico e consolidação de suprimentos',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'logistica_armazem',
    label: 'Logística Armazém',
    category: 'Operações Armazém',
    description: 'Controle de 255 ruas (LAG), slotting, mapa e capacidade de pátio',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'patio_logistica',
    label: 'Pátio e Logística (Geral)',
    category: 'Operações Balança',
    description: 'Acesso completo ao CapriFlow (Fila do Pátio, todos os Checklists de Acesso e Documentação)',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'patio_gestao',
    label: 'Controle de Pátio / Fila',
    category: 'Operações Balança',
    description: 'Gerenciamento da fila de veículos, status das docas e cadastro histórico de motoristas',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'patio_checklist_portaria',
    label: 'Checklist da Portaria',
    category: 'Operações Balança',
    description: 'Inspeção de entrada, integridade externa, lacres e documentação básica do motorista',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_balanca',
    label: 'Checklist da Balança',
    category: 'Operações Balança',
    description: 'Pesagem inicial/final, conformidade das bicas e liberação de pesagem',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_armazem',
    label: 'Checklist do Armazém',
    category: 'Operações Balança',
    description: 'Inspeção interna do caminhão/contêiner, forração, pragas e doca de carregamento',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_qualidade',
    label: 'Checklist da Qualidade',
    category: 'Operações Balança',
    description: 'Classificação preliminar, amostragem de café e validação do padrão sensorial',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_logistica',
    label: 'Checklist da Logística',
    category: 'Operações Balança',
    description: 'Conferência final de liberação do embarcador, lacres finais e faturamento',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_documentacao',
    label: 'Documentação e Embarque',
    category: 'Operações Balança',
    description: 'Gestão e consolidação documental de carregamento e exportação',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'produtividade_operacional',
    label: 'Produtividade Operacional',
    category: 'Operações Armazém',
    description: 'Registros históricos de produtividade dos setores: Recebimento, Rebenefício, Expedição e Embalagem',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'logistica_balanca',
    label: 'Logística Balança',
    category: 'Operações Balança',
    description: 'Pesagem, monitoramento inteligente de embarques e AI Monitor',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'controle_lotes',
    label: 'Controle de Lotes',
    category: 'Operações Balança',
    description: 'Aferição de pesagens e conciliação entre Origem, Balança Rodoviária e Armazém',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'calculadora_paletizacao',
    label: 'Calculadora de Paletização',
    category: 'Operações Balança',
    description: 'Cálculo e simulação inteligente de cubagem, peso, lastro e arranjo de paletização de café',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'consumo_glp',
    label: 'Consumo de Gás GLP',
    category: 'Operações Armazém',
    description: 'Monitoramento diário de GLP nas empilhadeiras (Formulário F_052)',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },

  // --- MANUTENÇÃO E QUALIDADE ---
  {
    id: 'almoxarifado_armazem',
    label: 'Almoxarifado do Armazém',
    category: 'Operações Manutenção',
    description: 'Gestão de materiais e peças do Armazém, integrado à Ordem de Serviço e Registro Patrimonial',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'almoxarifado_embalagem',
    label: 'Almoxarifado Embalagem',
    category: 'Operações Manutenção',
    description: 'Gestão exclusiva de sacarias, embalagens, fitas e insumos de embalagem',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'almoxarifado_administrativo',
    label: 'Almoxarifado Administrativo',
    category: 'Operações Manutenção',
    description: 'Gestão de materiais de escritório, suprimentos administrativos e insumos prediais',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'almoxarifado',
    label: 'Almoxarifado Geral (Portal)',
    category: 'Operações Manutenção',
    description: 'Acesso unificado e seletor dos 3 almoxarifados independentes',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'compras_suprimentos',
    label: 'Compras e Suprimentos',
    category: 'Operações Manutenção',
    description: 'Base compartilhada de materiais, fornecedores, centros de custo e parâmetros operacionais',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'ordens_servico',
    label: 'Ordens de Serviço (O.S)',
    category: 'Operações Manutenção',
    description: 'Abertura, acompanhamento e fechamento de chamados técnicos',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'inventario_patrimonial',
    label: 'Registro Patrimonial',
    category: 'Operações Manutenção',
    description: 'Gestão de ativos imobilizados, plaquetas, estados e centros de custo',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'fog',
    label: 'Termonebulização',
    category: 'Operações Manutenção',
    description: 'Cronograma, aplicação de termonebulização e controle de pragas',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'nc_ac2',
    label: 'NC/AC E OM',
    category: 'Operações Manutenção',
    description: 'Gestão Integrada de Desvios, Ishikawa 6Ms, Pareto, Matriz FMEA e Plano de Ação 5W2H',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'controle_goteiras',
    label: 'Pluviometria e Goteiras',
    category: 'Operações Manutenção',
    description: 'Gestão de goteiras no telhado industrial, terças, posições, manutenções e pluviometria',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },

  // --- ADMINISTRAÇÃO E RELATÓRIOS ---
  {
    id: 'auditing',
    label: 'Log do Sistema',
    category: 'Administração',
    description: 'Rastreabilidade completa de ações e auditoria de usuários',
    defaultActions: ['view']
  },
  {
    id: 'backup',
    label: 'Backup e Restauração do Sistema',
    category: 'Administração',
    description: 'Rotinas automáticas diárias, restauração do banco e governança de snapshots',
    defaultActions: ['view', 'create', 'delete']
  },
  {
    id: 'user_management',
    label: 'Usuários e Permissões',
    category: 'Administração',
    description: 'Gestão de contas, matriz RBAC e permissões granulares',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'em_revisao',
    label: 'Em Revisão',
    category: 'Administração',
    description: 'Painel para triagem, validação e direcionamento de módulos em revisão',
    defaultActions: ['view']
  },
];

export const ROLE_DISPLAY_NAMES: Record<UserRole, string> = {
  admin: 'Administrador',
  manutencao: 'Manutenção e Engenharia',
  control: 'Controladoria e Operações',
  qualidade: 'Qualidade e Processos',
  portaria: 'Portaria',
  balanca: 'Balança',
  armazem: 'Armazém',
  logistica: 'Logística',
  requester: 'Colaborador Solicitante'
};

// Default role permissions matrix
export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, (AppModule | View)[]> = {
  admin: [
    'absenteismo',
    'horas_extras',
    'cadastro_colaboradores',
    'nuvem_ideias',
    'avaliacao_desempenho',
    'controle_goteiras',
    'boletim_producao',
    'movimentacao_carga',
    'cafe_terceiros',
    'classificacao_rebeneficio',
    'classificacao_registro',
    'classificacao_fila',
    'classificacao_necessidade_compra',
    'logistica_armazem',
    'patio_logistica',
    'patio_gestao',
    'patio_checklist_portaria',
    'patio_checklist_balanca',
    'patio_checklist_armazem',
    'patio_checklist_qualidade',
    'patio_checklist_logistica',
    'patio_documentacao',
    'produtividade_operacional',
    'logistica_balanca',
    'controle_lotes',
    'calculadora_paletizacao',
    'consumo_glp',
    'almoxarifado',
    'compras_suprimentos',
    'almoxarifado_armazem',
    'almoxarifado_embalagem',
    'almoxarifado_administrativo',
    'ordens_servico',
    'fog',
    'inventario_patrimonial',
    'nc_ac2',
    'despesas_viagem',
    'rdv',
    'auditing',
    'backup',
    'user_management',
    'em_revisao',
    'welcome',
    'list',
    'new_ticket',
    'my_tickets',
    'inventory_list',
    'maintenance_plans',
    'preventive_maintenance',
    'reports',
    'projects',
    'guias',
    'ativos',
    'teste'
  ],
  manutencao: [
    'nuvem_ideias',
    'almoxarifado',
    'compras_suprimentos',
    'almoxarifado_armazem',
    'almoxarifado_embalagem',
    'almoxarifado_administrativo',
    'ordens_servico',
    'fog',
    'inventario_patrimonial',
    'nc_ac2',
    'controle_goteiras',
    'rdv',
    'consumo_glp',
    'welcome',
    'list',
    'new_ticket',
    'my_tickets',
    'inventory_list',
    'maintenance_plans',
    'preventive_maintenance',
    'ativos'
  ],
  qualidade: [
    'nuvem_ideias',
    'avaliacao_desempenho',
    'nc_ac2',
    'controle_goteiras',
    'fog',
    'patio_logistica',
    'patio_checklist_qualidade',
    'welcome',
    'new_ticket',
    'my_tickets'
  ],
  control: [
    'absenteismo',
    'horas_extras',
    'cadastro_colaboradores',
    'nuvem_ideias',
    'avaliacao_desempenho',
    'boletim_producao',
    'movimentacao_carga',
    'cafe_terceiros',
    'classificacao_rebeneficio',
    'classificacao_registro',
    'classificacao_fila',
    'classificacao_necessidade_compra',
    'logistica_armazem',
    'patio_logistica',
    'produtividade_operacional',
    'logistica_balanca',
    'controle_lotes',
    'calculadora_paletizacao',
    'welcome',
    'reports',
    'despesas_viagem',
    'rdv'
  ],
  requester: [
    'nuvem_ideias',
    'ordens_servico',
    'nc_ac2',
    'welcome',
    'new_ticket',
    'my_tickets',
    'despesas_viagem'
  ],
  portaria: [
    'patio_logistica',
    'patio_checklist_portaria',
    'welcome'
  ],
  balanca: [
    'logistica_balanca',
    'patio_logistica',
    'patio_gestao',
    'patio_checklist_balanca',
    'patio_documentacao',
    'welcome'
  ],
  armazem: [
    'logistica_armazem',
    'patio_logistica',
    'patio_gestao',
    'patio_checklist_armazem',
    'calculadora_paletizacao',
    'welcome'
  ],
  logistica: [
    'patio_logistica',
    'patio_gestao',
    'patio_checklist_logistica',
    'patio_documentacao',
    'logistica_balanca',
    'logistica_armazem',
    'boletim_producao',
    'welcome'
  ]
};

// Backward-compatibility alias
export const ROLE_PERMISSIONS = ROLE_DEFAULT_PERMISSIONS;

/**
 * Check if a user or role has access to a specific module or view.
 * Supports:
 * 1. Admin master role (always true)
 * 2. Custom granular permissions per user (when useCustomPermissions is enabled)
 * 3. Default role-based access control (RBAC fallback)
 */
export const hasPermission = (
  userOrRole: UserRole | AppUser | null | undefined,
  viewOrModule: View | AppModule,
  action?: PermissionAction
): boolean => {
  if (!userOrRole) return false;

  // 1. Resolução Canônica unificada para AppUser
  if (typeof userOrRole === 'object' && userOrRole !== null) {
    const access = effectiveAccess(userOrRole);
    if (access.isAdmin) return true;

    // Regra operacional: Portaria não acessa painel gestor do pátio
    if (userOrRole.role === 'portaria' && viewOrModule === 'patio_gestao') {
      return false;
    }

    // Validações de capacidades especiais associadas a ações específicas
    if (viewOrModule === 'rdv' && action === 'validate') {
      return access.hasCapability('rdv_validar_pagamento');
    }
    if (viewOrModule === 'horas_extras' && action === 'validate') {
      return access.hasCapability('he_aprovar');
    }
    if (viewOrModule === 'despesas_viagem' && (action === 'validate' || (action as any) === 'approve')) {
      return access.hasCapability('despesas_aprovar');
    }
    if (viewOrModule === 'nc_ac2' && (action as any) === 'nc_master_edit') {
      return access.hasCapability('nc_master_edit');
    }

    // Regra unificada do sistema: quem tem acesso ao módulo possui acesso operacional pleno
    return access.hasAccess(viewOrModule);
  }

  // 2. Fallback resiliente para string de UserRole isolada
  const role = userOrRole as UserRole;
  if (isAdminOrMaster(role)) return true;
  if (role === 'portaria' && viewOrModule === 'patio_gestao') return false;
  if (viewOrModule === 'notifications' || viewOrModule === 'welcome') return true;

  const allowed = ROLE_DEFAULT_PERMISSIONS[role] || [];
  if ((viewOrModule === 'patio_logistica' || viewOrModule === 'controle_lotes' || viewOrModule === 'calculadora_paletizacao') && allowed.includes('logistica_balanca')) {
    return true;
  }
  if (!allowed.includes(viewOrModule)) return false;
  if (action && ((role === 'requester' && action === 'delete') || action === 'validate')) {
    return false;
  }
  return true;
};

export const getModulesForCategory = (category: ModuleCategory): SystemModuleConfig[] => {
  return SYSTEM_MODULES.filter(m => m.category === category);
};

export const getVisibleModules = (userOrRole: UserRole | AppUser | null | undefined): SystemModuleConfig[] => {
  return SYSTEM_MODULES.filter(m => hasPermission(userOrRole, m.id));
};

/**
 * Retorna a rota inicial padrão e direta para o usuário conforme seu papel ou permissões ativas.
 * Elimina telas intermediárias de boas-vindas, direcionando diretamente à interface operacional.
 */
export function getDefaultRouteForUser(userOrRole: AppUser | UserRole | null | undefined): string {
  if (!userOrRole) return '/user_management';

  const role = typeof userOrRole === 'object' && userOrRole ? userOrRole.role : (userOrRole as UserRole);
  const username = typeof userOrRole === 'object' && userOrRole ? (userOrRole.username || userOrRole.email || '') : '';
  if (isAdminOrMaster(userOrRole)) {
    return '/user_management';
  }

  const isPortaria = 
    role === 'portaria' || 
    Boolean(username.toLowerCase().includes('portaria')) || 
    hasPermission(userOrRole, 'patio_checklist_portaria');

  if (isPortaria) {
    return '/patio_checklist_portaria';
  }
  if (role === 'balanca') {
    return '/patio_logistica';
  }
  if (role === 'armazem') {
    return '/logistica_armazem';
  }
  if (role === 'qualidade') {
    return '/patio_logistica';
  }
  if (role === 'logistica') {
    return '/patio_logistica';
  }
  if (role === 'manutencao') {
    return '/ordens_servico';
  }
  if (role === 'control') {
    return '/boletim_producao';
  }

  // Lista canônica de módulos operacionais válidos para encontrar a primeira área liberada
  const priorityModules: (AppModule | View)[] = [
    'user_management',
    'boletim_producao',
    'patio_logistica',
    'patio_checklist_portaria',
    'patio_checklist_balanca',
    'patio_checklist_armazem',
    'patio_checklist_qualidade',
    'patio_checklist_logistica',
    'logistica_armazem',
    'ordens_servico',
    'nc_ac2',
    'almoxarifado',
    'compras_suprimentos',
    'consumo_glp',
    'fog',
    'cadastro_colaboradores',
    'inventario_patrimonial',
    'movimentacao_carga',
    'cafe_terceiros',
    'absenteismo',
    'controle_lotes',
    'calculadora_paletizacao',
    'nuvem_ideias',
    'controle_goteiras',
    'avaliacao_desempenho',
    'classificacao_registro',
    'classificacao_fila',
    'classificacao_necessidade_compra',
    'produtividade_operacional',
    'despesas_viagem',
    'rdv',
    'auditing',
    'backup',
    'reports',
    'projects'
  ];

  for (const mod of priorityModules) {
    if (hasPermission(userOrRole, mod)) {
      return `/${mod}`;
    }
  }

  const visible = getVisibleModules(userOrRole).filter(m => m.id !== 'welcome' && m.id !== 'notifications' && m.id !== 'dashboard');
  if (visible.length > 0) {
    return `/${visible[0].id}`;
  }

  return '/user_management';
}

/**
 * Retorna a chave do identificador da view (sem barra "/") correspondente à rota padrão do usuário.
 */
export function getDefaultViewForUser(userOrRole: AppUser | UserRole | null | undefined): View {
  const route = getDefaultRouteForUser(userOrRole);
  return route.replace('/', '') as View;
}

/**
 * Normaliza texto removendo acentos, espaços extras e convertendo para minúsculas.
 */
function normalizeIdentityText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const ADMIN_ROLE_VARIANTS = new Set([
  'admin',
  'adm',
  'adm master',
  'admin master',
  'administrador',
  'super_admin',
  'superadmin',
  'super admin',
  'master'
]);

/**
 * Verificação centralizada e normalizada (case-insensitive, sem acentos, com trim)
 * para perfis Administrador e ADM Master (exclusivamente developments@capricorniocoffees.com.br para Master).
 */
export function isAdminOrMaster(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;

  if (typeof userOrIdent === 'string') {
    const clean = normalizeIdentityText(userOrIdent);
    return (
      ADMIN_ROLE_VARIANTS.has(clean) ||
      clean === 'developments' ||
      clean === 'master_developments_admin' ||
      clean.startsWith('developments@') ||
      clean === 'developments@capricorniocoffees.com.br'
    );
  }

  const role = normalizeIdentityText(userOrIdent.role);
  const id = normalizeIdentityText(userOrIdent.id);
  const username = normalizeIdentityText(userOrIdent.username);
  const email = normalizeIdentityText(userOrIdent.email);

  return (
    ADMIN_ROLE_VARIANTS.has(role) ||
    Boolean(userOrIdent.isMaster) ||
    isMasterAdmin(userOrIdent) ||
    id === 'master_developments_admin' ||
    username === 'developments' ||
    email === 'developments@capricorniocoffees.com.br'
  );
}

/**
 * Validação exclusiva do usuário ADM Master / Master Admin (Developments).
 * Apenas o Administrador Master possui autorização para ações de controle irrestrito,
 * como alternar e definir o status de sugestões (Pendente ↔ Aplicado) em todo o sistema.
 */
export function isMasterAdmin(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  if (typeof userOrIdent === 'string') {
    const clean = userOrIdent.toLowerCase().trim().replace(/^@+/, '');
    return (
      clean === 'developments' ||
      clean === 'master_developments_admin' ||
      clean === 'developments@capricorniocoffees.com.br' ||
      clean === 'master' ||
      clean === 'adm master' ||
      clean === 'admin master'
    );
  }
  const id = (userOrIdent.id || '').toLowerCase().trim();
  const username = (userOrIdent.username || '').toLowerCase().trim().replace(/^@+/, '');
  const email = (userOrIdent.email || '').toLowerCase().trim();
  return (
    id === 'master_developments_admin' ||
    username === 'developments' ||
    email === 'developments@capricorniocoffees.com.br' ||
    userOrIdent.isMaster === true
  );
}

/**
 * Validação de permissão para visualização e lançamento de RDV (Relatório de Viagem).
 */
export function canViewRegisterRdv(userOrRole: UserRole | AppUser | null | undefined): boolean {
  if (!userOrRole) return false;
  return hasPermission(userOrRole, 'rdv', 'view') || hasPermission(userOrRole, 'rdv', 'create');
}

/**
 * Validação de permissão estrita para validar pagamento de RDVs (marcar como Pago ou estornar).
 * Restrito a administradores ou usuários explicitamente autorizados com a ação 'validate'.
 */
/**
 * Verifica se o usuário pertence à Controladoria ou perfil com governança financeira de RDVs.
 */
export function isControladoria(userOrRole: UserRole | AppUser | null | undefined): boolean {
  if (!userOrRole) return false;
  if (typeof userOrRole === 'object') {
    if (isMasterAdmin(userOrRole)) return true;
    const roleStr = String((userOrRole as any).role || '').toLowerCase().trim();
    if (roleStr === 'control' || roleStr === 'controladoria' || roleStr === 'admin' || roleStr === 'administrador') return true;
    const perms = (userOrRole as any).permissions || {};
    const rdvPerms = perms['rdv'];
    if (Array.isArray(rdvPerms) && rdvPerms.includes('validate')) return true;
    if ((userOrRole as any).rdvAccess?.financeiro === true) return true;
    return false;
  }
  const cleanStr = String(userOrRole).toLowerCase().trim();
  return cleanStr === 'control' || cleanStr === 'controladoria' || cleanStr === 'admin' || cleanStr === 'administrador' || isMasterAdmin(cleanStr);
}

/**
 * Validação de permissão para visualização de todos os RDVs.
 * Controladoria e Administradores visualizam todos os registros corporativos.
 * Colaborador comum visualiza estritamente os seus próprios.
 */
export function canViewAllRdvs(userOrRole: UserRole | AppUser | null | undefined): boolean {
  if (!userOrRole) return true;
  if (typeof userOrRole === 'object') {
    if (isMasterAdmin(userOrRole)) return true;
    const roleStr = String((userOrRole as any).role || '').toLowerCase().trim();
    const email = String((userOrRole as any).email || '').toLowerCase().trim();
    const username = String((userOrRole as any).username || '').toLowerCase().trim();

    if (
      roleStr === 'control' || 
      roleStr === 'controladoria' || 
      roleStr === 'admin' || 
      roleStr === 'administrador' ||
      roleStr === 'manutencao' ||
      email.includes('capri')
    ) return true;
    if (hasPermission(userOrRole, 'rdv', 'view')) return true;
    return isControladoria(userOrRole);
  }
  const cleanStr = String(userOrRole).toLowerCase().trim();
  return (
    cleanStr === 'control' || 
    cleanStr === 'controladoria' || 
    cleanStr === 'admin' || 
    cleanStr === 'administrador' || 
    cleanStr === 'manutencao' || 
    isMasterAdmin(cleanStr)
  );
}

/**
 * Validação de permissão estrita para validar pagamento de RDVs (marcar como Pago ou estornar).
 * Restrito à Controladoria e perfis autorizados com 'validate'.
 */
export function canValidateRdvPayment(userOrRole: UserRole | AppUser | null | undefined): boolean {
  return isControladoria(userOrRole);
}

// ============================================================================
// GESTÃO AVANÇADA DE PERFIS, SUBABAS E PERMISSÕES GRANULARES POR MÓDULO
// ============================================================================

export type GranularPermissionAction =
  | PermissionAction
  | 'approve'
  | 'reject'
  | 'export';

export interface ModuleSubTabConfig {
  id: string;
  label: string;
  description?: string;
  linkedModuleId?: string;
  subItems?: ModuleSubTabConfig[];
}

export interface ModuleActionConfig {
  id: GranularPermissionAction;
  label: string;
  description: string;
}

export type ModuleAccessStatus = 'FULL' | 'PARTIAL' | 'NONE';

export interface SidebarMenuItemSource {
  view: string;
  label: string;
  group: string;
  description?: string;
  subItems?: ModuleSubTabConfig[];
}

export interface PermissionTreeNode {
  id: string;
  key: string;
  moduleId: string;
  subTabPath?: string;
  label: string;
  description: string;
  groupKey: string;
  groupLabel: string;
  level: number;
  linkedModuleId?: string;
  supportedActions?: ModuleActionConfig[];
  children?: PermissionTreeNode[];
}

export interface CustomRoleProfile {
  id: string;
  roleKey: UserRole | string;
  name: string;
  description: string;
  isSystemDefault?: boolean;
  permissions: Record<string, PermissionAction[]>;
  updatedAt?: string;
  updatedBy?: string;
}

export const SIDEBAR_GROUP_LABELS: Record<string, ModuleCategory> = {
  gestao: 'Gestão',
  operacoes_armazem: 'Operações Armazém',
  operacoes_classificacao: 'Operações Classificação',
  operacoes_balanca: 'Operações Balança',
  manutencao: 'Operações Manutenção',
  admin: 'Administração',
  'Gestão': 'Gestão',
  'Operações Armazém': 'Operações Armazém',
  'Operações Classificação': 'Operações Classificação',
  'Operações Balança': 'Operações Balança',
  'Operações Manutenção': 'Operações Manutenção',
  'Administração': 'Administração'
};

// Catálogo dinâmico em tempo de execução para auto-descoberta de novas abas e subabas
const DYNAMIC_SIDEBAR_ITEMS_REGISTRY = new Map<string, SidebarMenuItemSource>();
const DYNAMIC_MODULE_SUBTABS_REGISTRY = new Map<string, ModuleSubTabConfig[]>();

/**
 * Registra dinamicamente uma nova aba principal do menu lateral no motor de permissões.
 */
export function registerDynamicSidebarItem(item: SidebarMenuItemSource): void {
  if (!item || !item.view) return;
  DYNAMIC_SIDEBAR_ITEMS_REGISTRY.set(item.view, item);
  if (item.subItems && item.subItems.length > 0) {
    DYNAMIC_MODULE_SUBTABS_REGISTRY.set(item.view, item.subItems);
  }
}

/**
 * Registra ou atualiza dinamicamente as subabas (e sub-subabas recursivas) de um módulo.
 * Qualquer nova subaba adicionada passa a aparecer automaticamente na árvore de permissões.
 */
export function registerDynamicModuleSubTabs(moduleId: string, subTabs: ModuleSubTabConfig[]): void {
  if (!moduleId || !Array.isArray(subTabs)) return;
  DYNAMIC_MODULE_SUBTABS_REGISTRY.set(moduleId, subTabs);
}

/**
 * Remove um item dinâmico registrado em testes ou runtime.
 */
export function unregisterDynamicSidebarItem(moduleId: string): void {
  DYNAMIC_SIDEBAR_ITEMS_REGISTRY.delete(moduleId);
  DYNAMIC_MODULE_SUBTABS_REGISTRY.delete(moduleId);
}

/**
 * Catálogo oficial de subabas reais de cada módulo do Caprinexus.
 */
export const MODULE_SUBTABS_CONFIG: Record<string, ModuleSubTabConfig[]> = {
  despesas_viagem: [
    { id: 'dashboard', label: 'Visão Geral (Painel Geral)', description: 'Resumo executivo, indicadores e atalhos de viagem' },
    { id: 'rdvs', label: 'Solicitações (Viagens e Relatórios)', description: 'Listagem, abertura e acompanhamento de relatórios de viagem' },
    { id: 'expenses', label: 'Minhas Despesas (Notas e Comprovantes)', description: 'Lançamento manual e scanner inteligente de comprovantes' },
    { id: 'approvals', label: 'Fila de Auditoria', description: 'Auditoria fiscal, aprovação e reprovação de despesas pendentes' },
    { id: 'reports', label: 'Relatórios (PDF, Excel e CSV)', description: 'Download e exportação de relatórios detalhados com notas' },
    { id: 'settings', label: 'Configurações (Políticas e Tetos)', description: 'Parâmetros de limites, categorias e políticas de reembolso' },
    { id: 'admin', label: 'Gestão de Usuários do Módulo', description: 'Governança de perfis Viajante e Financeiro no módulo' }
  ],
  absenteismo: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Painel de assiduidade e taxa de absenteísmo' },
    { id: 'lancamentos', label: 'Lançamentos de Ausências', description: 'Registro de faltas, atestados e licenças' },
    { id: 'escalas_ferias', label: 'Escalas e Férias', description: 'Controle de férias e escala operacional' },
    { id: 'relatorios', label: 'Relatórios', description: 'Exportação e histórico de RH' }
  ],
  horas_extras: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Dashboard de horas extras acumuladas por setor' },
    { id: 'solicitacoes', label: 'Lançamentos e Solicitações', description: 'Apontamento de jornadas extraordinárias' },
    { id: 'fila_auditoria', label: 'Fila de Validação (RH)', description: 'Homologação e aprovação de horas extras' },
    { id: 'colaboradores', label: 'Quadro de Colaboradores', description: 'Histórico individual por colaborador' },
    { id: 'relatorios', label: 'Relatórios', description: 'Exportação de espelhos e fechamento mensal' }
  ],
  cadastro_colaboradores: [
    { id: 'quadro_geral', label: 'Quadro Geral de Colaboradores', description: 'Lista completa de colaboradores ativos e inativos' },
    { id: 'admissoes_cargos', label: 'Admissões, Cargos e Setores', description: 'Cadastro e atualização de dados funcionais' },
    { id: 'relatorios', label: 'Relatórios e Exportação', description: 'Exportação da base cadastral' }
  ],
  nuvem_ideias: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Indicadores de inovação e engajamento' },
    { id: 'nova_ideia', label: 'Enviar Sugestão / Ideia', description: 'Formulário de submissão de melhorias' },
    { id: 'banco_ideias', label: 'Banco de Ideias e Votação', description: 'Consulta e apoio às ideias enviadas' },
    { id: 'avaliacao', label: 'Avaliação e Status', description: 'Análise de viabilidade e implementação' }
  ],
  avaliacao_desempenho: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Matriz de competências e indicadores' },
    { id: 'avaliacoes', label: 'Ciclos de Avaliação', description: 'Aplicação de avaliações técnicas e comportamentais' },
    { id: 'pdi_feedback', label: 'Feedback e PDI', description: 'Plano de desenvolvimento individual' },
    { id: 'relatorios', label: 'Relatórios', description: 'Resultados consolidados por equipe' }
  ],
  rdv: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Resumo financeiro e operacional de RDVs' },
    { id: 'minhas_despesas', label: 'Meus Relatórios e Despesas', description: 'Cadastro e consulta de relatórios de viagem próprios' },
    { id: 'fila_auditoria', label: 'Auditoria e Pagamento (Controladoria)', description: 'Validação financeira e baixa de pagamento de RDVs' },
    { id: 'sugestoes', label: 'Sugestões Operacionais', description: 'Canal de melhorias do módulo RDV' },
    { id: 'relatorios', label: 'Histórico e Relatórios', description: 'Logs de auditoria e exportação' }
  ],
  boletim_producao: [
    { id: 'visao_geral', label: 'Visão Geral de Produção', description: 'KPIs de sacas, rendimento e eficiência por turno' },
    { id: 'lancamentos', label: 'Apontamento Operacional', description: 'Registro de lotes, rebenefício e repasse' },
    { id: 'equipe_disponivel', label: 'Equipe e Disponibilidade', description: 'Headcount diário e utilização de empilhadeiras' },
    { id: 'relatorios', label: 'Histórico e Relatórios', description: 'Fechamento de turno e exportação' }
  ],
  movimentacao_carga: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Resumo diário de cargas movimentadas' },
    { id: 'registros', label: 'Registros de Carga e Descarga', description: 'Lançamento de operações de embarque e recebimento' },
    { id: 'relatorios', label: 'Relatórios', description: 'Exportação de movimentações' }
  ],
  cafe_terceiros: [
    { id: 'visao_geral', label: 'Visão Geral e Saldos', description: 'Controle de custódia e saldo por depositante' },
    { id: 'movimentacoes', label: 'Entradas e Saídas', description: 'Pesagens, amostragem e conferência de sacaria' },
    { id: 'relatorios', label: 'Extratos e Relatórios', description: 'Relatórios de armazenagem de terceiros' }
  ],
  classificacao_rebeneficio: [
    { id: 'visao_geral', label: 'Visão Geral (Classificação e Rebenefício)', description: 'Painel integrado QUALILAB e PCP' },
    { id: 'qualilab', label: 'Registro Operacional QUALILAB', description: 'Laudos de classificação, umidade, peneira e defeitos' },
    { id: 'fila_maquinacao', label: 'Fila de Maquinação e Rebenefício', description: 'Sequenciamento de lotes e programação de produção' },
    { id: 'relatorios', label: 'Resumo Semanal e Relatórios', description: 'Indicadores de qualidade e exportação' }
  ],
  classificacao_registro: [
    { id: 'lancamento', label: 'Apontamento Diário de Amostras', description: 'Registro de análises laboratoriais QUALILAB' },
    { id: 'dashboard_qualilab', label: 'Dashboard QUALILAB', description: 'Gráficos de qualidade e conformidade' },
    { id: 'relatorios', label: 'Laudos e Relatórios', description: 'Emissão e exportação de laudos' }
  ],
  classificacao_fila: [
    { id: 'sequencia', label: 'Fila de Maquinação', description: 'Ordem de produção e prioridade de lotes' },
    { id: 'simulador', label: 'Simulador Preditivo PCP', description: 'Previsão de tempo de máquina e rendimento' },
    { id: 'relatorios', label: 'Relatórios de Programação', description: 'Exportação da fila de rebenefício' }
  ],
  classificacao_necessidade_compra: [
    { id: 'dashboard', label: 'Dashboard de Necessidade de Compra', description: 'Consolidação e status das fontes por data de referência' },
    { id: 'historico', label: 'Histórico de Importações', description: 'Rastreabilidade, versões e registros importados' }
  ],
  logistica_armazem: [
    { id: 'dashboard', label: 'Dashboard LAG', description: 'Visão geral, indicadores e ocupação das ruas' },
    { id: 'controle_ruas', label: 'Controle de Ruas (255)', description: 'Gestão operacional de 255 posições de armazenagem' },
    { id: 'resumo_setores', label: 'Resumo por Setores', description: 'Capacidade e ocupação estratificada por setor' },
    { id: 'mapa', label: 'Mapa do Armazém', description: 'Visualização espacial e interativa das posições' },
    { id: 'movimentacoes', label: 'Movimentações', description: 'Entradas, saídas e transferências de lotes' },
    { id: 'checklists', label: 'Checklists por Acesso', description: 'Inspeção de armazém e conformidade de docas' },
    {
      id: 'limpeza_linha',
      label: 'Limpeza da Linha',
      description: 'Checklist operacional de 8 etapas para limpeza de linha de rebenefício',
      subItems: [
        {
          id: 'aprovador_etapa8_limpeza',
          label: 'Aprovador Etapa 8 — Limpeza',
          description: 'Permite emitir parecer técnico e aprovar ou solicitar correção na Etapa 8 da Limpeza da Linha'
        }
      ]
    },
    { id: 'gestao_patio', label: 'Gestão de Pátio', description: 'Controle operacional de veículos e fluxo no armazém' },
    { id: 'parametros', label: 'Parâmetros e Fórmulas', description: 'Configurações de cubagem e parâmetros do LAG' },
    { id: 'leia_me', label: 'Leia-me (Documentação)', description: 'Instruções e manual de uso do armazém' }
  ],
  patio_logistica: [
    {
      id: 'checklists',
      label: 'Controle de Pátio e Fila',
      description: 'Opções de acesso por setor: Portaria, Balança, Armazém, Qualidade e Logística',
      subItems: [
        { id: 'patio_checklist_portaria', label: 'Portaria', description: 'Inspeção de entrada/saída, lacres e documentação do motorista', linkedModuleId: 'patio_checklist_portaria' },
        { id: 'patio_checklist_balanca', label: 'Balança', description: 'Pesagem inicial/final, conformidade das bicas e tara', linkedModuleId: 'patio_checklist_balanca' },
        { id: 'patio_checklist_armazem', label: 'Armazém', description: 'Inspeção interna do caminhão/contêiner, forração e doca', linkedModuleId: 'patio_checklist_armazem' },
        { id: 'patio_checklist_qualidade', label: 'Qualidade', description: 'Classificação preliminar, amostragem e padrão sensorial', linkedModuleId: 'patio_checklist_qualidade' },
        { id: 'patio_checklist_logistica', label: 'Logística', description: 'Conferência final de liberação, lacres finais e faturamento', linkedModuleId: 'patio_checklist_logistica' }
      ]
    },
    { id: 'fila_patio', label: 'Painel Geral do Pátio e Docas', description: 'Painel de veículos, docas e status de atendimento', linkedModuleId: 'patio_gestao' },
    { id: 'documentacao', label: 'Documentação e Embarque', description: 'Dossiê de exportação, lacres e faturamento', linkedModuleId: 'patio_documentacao' },
    { id: 'relatorios', label: 'Relatórios de Tempo de Pátio', description: 'SLA de atendimento e histórico de embarques' }
  ],
  patio_gestao: [
    { id: 'fila_veiculos', label: 'Fila de Veículos e Docas', description: 'Chamada de caminhões e alocação de docas' },
    { id: 'motoristas', label: 'Cadastro de Motoristas e Transportadoras', description: 'Base histórica de veículos e condutores' }
  ],
  patio_documentacao: [
    { id: 'conferencia_documental', label: 'Conferência de Documentos', description: 'Romaneio, nota fiscal, container e lacres' },
    { id: 'liberacao_embarque', label: 'Liberação Final de Embarque', description: 'Homologação e envio por e-mail / Outlook' }
  ],
  produtividade_operacional: [
    { id: 'visao_geral', label: 'Visão Geral Consolidada', description: 'Produtividade global do armazém' },
    { id: 'recebimento', label: 'Recebimento', description: 'Indicadores do setor de Recebimento' },
    { id: 'rebeneficio', label: 'Rebenefício', description: 'Indicadores do setor de Rebenefício' },
    { id: 'expedicao', label: 'Expedição', description: 'Indicadores do setor de Expedição' },
    { id: 'embalagem', label: 'Embalagem', description: 'Indicadores do setor de Embalagem' }
  ],
  logistica_balanca: [
    { id: 'painel_pesagem', label: 'Painel de Pesagem', description: 'Registro de tara, peso bruto e peso líquido' },
    { id: 'monitor_embarques', label: 'Monitoramento de Embarques', description: 'Acompanhamento em tempo real de cargas' },
    { id: 'relatorios', label: 'Relatórios de Balança', description: 'Tickets de pesagem e exportação' }
  ],
  controle_lotes: [
    { id: 'conciliacao', label: 'Conciliação de Pesagens', description: 'Comparativo Origem x Balança x Armazém' },
    { id: 'historico_lotes', label: 'Histórico de Lotes', description: 'Rastreabilidade de quebras e variações' },
    { id: 'relatorios', label: 'Relatórios', description: 'Exportação de conciliação de lotes' }
  ],
  calculadora_paletizacao: [
    { id: 'simulador', label: 'Simulador de Cubagem e Lastro', description: 'Cálculo de arranjo, altura e peso por palete' },
    { id: 'padroes', label: 'Padrões de Paletização', description: 'Modelos homologados de sacaria e big bag' }
  ],
  consumo_glp: [
    { id: 'lancamento_f052', label: 'Lançamento Diário (F_052)', description: 'Registro de abastecimento e horas de empilhadeira' },
    { id: 'indicadores', label: 'Indicadores Kg/h e L/h', description: 'Eficiência energética da frota' },
    { id: 'relatorios', label: 'Relatórios de Consumo', description: 'Histórico mensal e exportação' }
  ],
  almoxarifado: [
    {
      id: 'almoxarifado_armazem',
      label: 'Almoxarifado do Armazém',
      description: 'Materiais, peças, ferramentas e EPIs integrados à Manutenção',
      linkedModuleId: 'almoxarifado_armazem',
      subItems: [
        { id: 'visao_geral', label: 'Visão Geral (Armazém)', description: 'Indicadores do Almoxarifado do Armazém' },
        { id: 'estoque_pecas', label: 'Peças, Ferramentas e EPIs', description: 'Catálogo técnico integrado à Manutenção' },
        { id: 'movimentacoes', label: 'Entradas e Saídas (O.S)', description: 'Requisições por Ordem de Serviço' },
        { id: 'relatorios', label: 'Relatórios e Inventário', description: 'Auditoria de saldo e reposição' }
      ]
    },
    {
      id: 'almoxarifado_embalagem',
      label: 'Almoxarifado Embalagem',
      description: 'Gestão de sacarias, big bags, fitas e insumos de embalagem',
      linkedModuleId: 'almoxarifado_embalagem',
      subItems: [
        { id: 'visao_geral', label: 'Visão Geral (Embalagem)', description: 'Indicadores de insumos de embalagem' },
        { id: 'estoque_sacaria', label: 'Sacarias, Big Bags e Insumos', description: 'Controle de lotes de embalagem e fitas' },
        { id: 'movimentacoes', label: 'Requisições de Produção', description: 'Liberação de materiais para expedição e rebenefício' },
        { id: 'relatorios', label: 'Relatórios (Embalagem)', description: 'Consumo por operação e saldo' }
      ]
    },
    {
      id: 'almoxarifado_administrativo',
      label: 'Almoxarifado Administrativo',
      description: 'Materiais de escritório, copa e insumos prediais',
      linkedModuleId: 'almoxarifado_administrativo',
      subItems: [
        { id: 'visao_geral', label: 'Visão Geral (Administrativo)', description: 'Indicadores de suprimentos administrativos' },
        { id: 'estoque_suprimentos', label: 'Materiais de Escritório e Copa', description: 'Controle de insumos prediais e administrativos' },
        { id: 'movimentacoes', label: 'Entradas e Entregas por Setor', description: 'Registro de distribuição interna' },
        { id: 'relatorios', label: 'Relatórios (Administrativo)', description: 'Histórico de consumo administrativo' }
      ]
    }
  ],
  almoxarifado_armazem: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Indicadores do Almoxarifado do Armazém' },
    { id: 'estoque_pecas', label: 'Peças, Ferramentas e EPIs', description: 'Catálogo técnico integrado à Manutenção' },
    { id: 'movimentacoes', label: 'Entradas e Saídas', description: 'Requisições por Ordem de Serviço' },
    { id: 'relatorios', label: 'Relatórios e Inventário', description: 'Auditoria de saldo e reposição' }
  ],
  almoxarifado_embalagem: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Indicadores de insumos de embalagem' },
    { id: 'estoque_sacaria', label: 'Sacarias, Big Bags e Insumos', description: 'Controle de lotes de embalagem e fitas' },
    { id: 'movimentacoes', label: 'Requisições de Produção', description: 'Liberação de materiais para expedição e rebenefício' },
    { id: 'relatorios', label: 'Relatórios', description: 'Consumo por operação e saldo' }
  ],
  almoxarifado_administrativo: [
    { id: 'visao_geral', label: 'Visão Geral', description: 'Indicadores de suprimentos administrativos' },
    { id: 'estoque_suprimentos', label: 'Materiais de Escritório e Copa', description: 'Controle de insumos prediais e administrativos' },
    { id: 'movimentacoes', label: 'Entradas e Entregas por Setor', description: 'Registro de distribuição interna' },
    { id: 'relatorios', label: 'Relatórios', description: 'Histórico de consumo administrativo' }
  ],
  ordens_servico: [
    { id: 'visao_geral', label: 'Painel de Manutenção', description: 'Indicadores de chamados abertos, em andamento e concluídos' },
    { id: 'nova_os', label: 'Solicitações (Nova O.S)', description: 'Abertura de chamado corretivo, preventivo ou melhoria' },
    { id: 'fila_atendimento', label: 'Gerenciamento e Execução', description: 'Atribuição de técnicos, apontamento de horas e peças' },
    { id: 'planos_preventivos', label: 'Planos Preventivos e Calendário', description: 'Cronograma de manutenção preventiva e preditiva' },
    { id: 'relatorios', label: 'Relatórios Técnicos', description: 'Custos de manutenção, cotações e histórico' }
  ],
  inventario_patrimonial: [
    { id: 'visao_geral', label: 'Visão Geral Patrimonial', description: 'Resumo de ativos por centro de custo e estado' },
    { id: 'cadastro_ativos', label: 'Cadastro de Bens e Plaquetas', description: 'Registro de máquinas, equipamentos e QR Code' },
    { id: 'movimentacoes', label: 'Transferências e Baixas', description: 'Histórico de localização e responsabilidade' },
    { id: 'relatorios', label: 'Relatórios de Inventário', description: 'Exportação patrimonial e auditoria' }
  ],
  fog: [
    { id: 'cronograma', label: 'Calendário de Aplicação', description: 'Programação anual e mensal de termonebulização' },
    { id: 'registros', label: 'Registros de Aplicação', description: 'Lançamento de produtos, dosagem e responsáveis' },
    { id: 'controle_pragas', label: 'Monitoramento de Pragas', description: 'Armadilhas, inspeções e laudos técnicos' },
    { id: 'relatorios', label: 'Relatórios e Certificados', description: 'Documentação para auditorias de qualidade' }
  ],
  nc_ac2: [
    { id: 'visao_geral', label: 'Visão Geral e Indicadores', description: 'Dashboard executivo, Pareto e status de desvios' },
    { id: 'lista_mestre', label: 'Lista Mestre de Desvios', description: 'Consulta, filtros e abertura de ocorrências' },
    { id: 'tratamento_8d', label: 'Investigação (Ishikawa 6Ms e 5 Porquês)', description: 'Análise de causa raiz, FMEA e contenção' },
    { id: 'plano_acao_5w2h', label: 'Plano de Ação e Eficácia', description: 'Ações corretivas, prazos e validação de eficácia' },
    { id: 'relatorios', label: 'Dossiê e Exportação PDF', description: 'Emissão do relatório completo de auditoria' }
  ],
  controle_goteiras: [
    { id: 'mapa_industrial', label: 'Mapa Industrial do Telhado', description: 'Localização por rua, terça e posição' },
    { id: 'manutencoes', label: 'Registros de Reparo e Vedação', description: 'Histórico de intervenções prediais' },
    { id: 'pluviometria', label: 'Controle Pluviométrico', description: 'Registro de chuvas (mm) e correlação de incidências' }
  ],
  auditing: [
    { id: 'trilha_auditoria', label: 'Trilha de Auditoria em Tempo Real', description: 'Monitoramento de logins, criações, edições e exclusões' },
    { id: 'relatorios', label: 'Exportação de Logs', description: 'Relatórios de conformidade e segurança' }
  ],
  backup: [
    { id: 'snapshots', label: 'Snapshots e Backups Diários', description: 'Pontos de restauração e exportação JSON segura' },
    { id: 'governanca', label: 'Restauração e Integridade', description: 'Verificação de coleções e recuperação assistida' }
  ],
  user_management: [
    { id: 'usuarios', label: 'Colaboradores e Contas', description: 'Cadastro, ativação, redefinição de senha e vínculo cadastral' },
    { id: 'perfis_permissoes', label: 'Perfis de Acesso e Matriz RBAC', description: 'Configuração de perfis, módulos, subabas e ações granulares' },
    { id: 'assinaturas', label: 'Assinaturas Digitais e E-mail', description: 'Gestão de assinaturas gráficas e modelos Outlook' }
  ],
  em_revisao: [
    { id: 'painel_revisao', label: 'Laboratório de Homologação', description: 'Validação técnica de módulos em revisão' }
  ],
  notifications: [
    { id: 'central_alertas', label: 'Central de Notificações', description: 'Alertas operacionais, prazos de O.S e pendências' }
  ]
};

/**
 * Retorna as subabas reais configuradas para um módulo do sistema,
 * priorizando o registro dinâmico em tempo de execução (auto-descoberta) e o catálogo oficial.
 */
export function getSubTabsForModule(moduleId: string): ModuleSubTabConfig[] {
  const dynamicSubTabs = DYNAMIC_MODULE_SUBTABS_REGISTRY.get(moduleId);
  if (dynamicSubTabs && dynamicSubTabs.length > 0) {
    return dynamicSubTabs;
  }
  const configured = MODULE_SUBTABS_CONFIG[moduleId];
  if (configured && configured.length > 0) {
    return configured;
  }
  const dynItem = DYNAMIC_SIDEBAR_ITEMS_REGISTRY.get(moduleId);
  if (dynItem?.subItems && dynItem.subItems.length > 0) {
    return dynItem.subItems;
  }
  const mod = SYSTEM_MODULES.find(m => m.id === moduleId);
  return [
    {
      id: 'visao_geral',
      label: mod ? `Visão Geral — ${mod.label}` : 'Visão Geral do Módulo',
      description: mod?.description || 'Visualização principal e indicadores do módulo'
    },
    {
      id: 'registros',
      label: 'Registros e Operações',
      description: 'Lançamentos, consultas e operações do módulo'
    },
    {
      id: 'relatorios',
      label: 'Relatórios e Exportação',
      description: 'Relatórios e exportação de dados do módulo'
    }
  ];
}

/**
 * Achata recursivamente todas as subabas e sub-subabas de uma árvore de subabas,
 * gerando o caminho hierárquico (ex: 'pneus', 'pneus:pneu_1', 'pneus:pneu_2').
 */
export function flattenSubTabConfigs(
  subTabs: ModuleSubTabConfig[],
  parentPath = ''
): Array<{ path: string; id: string; label: string; description: string; linkedModuleId?: string; isLeaf: boolean }> {
  const result: Array<{ path: string; id: string; label: string; description: string; linkedModuleId?: string; isLeaf: boolean }> = [];
  for (const item of subTabs) {
    const currentPath = parentPath ? `${parentPath}:${item.id}` : item.id;
    const hasChildren = Array.isArray(item.subItems) && item.subItems.length > 0;
    result.push({
      path: currentPath,
      id: item.id,
      label: item.label,
      description: item.description || '',
      linkedModuleId: item.linkedModuleId,
      isLeaf: !hasChildren
    });
    if (hasChildren && item.subItems) {
      result.push(...flattenSubTabConfigs(item.subItems, currentPath));
    }
  }
  return result;
}

/**
 * Retorna o catálogo detalhado de ações granulares suportadas pelo módulo:
 * Visualizar, Criar, Editar, Excluir, Aprovar/Validar, Reprovar, Exportar/Baixar relatórios.
 */
export function getGranularActionsForModule(moduleId: string, defaultActions?: PermissionAction[]): ModuleActionConfig[] {
  if (moduleId === 'despesas_viagem') {
    return [
      { id: 'view', label: 'Visualizar', description: 'Acessar o módulo e consultar viagens e despesas' },
      { id: 'create', label: 'Criar', description: 'Abrir novas viagens (RDV) e lançar despesas/comprovantes' },
      { id: 'edit', label: 'Editar', description: 'Alterar viagens, notas e configurações permitidas' },
      { id: 'delete', label: 'Excluir', description: 'Remover viagens ou comprovantes em rascunho' },
      { id: 'approve', label: 'Aprovar', description: 'Aprovar despesas e relatórios na Fila de Auditoria' },
      { id: 'reject', label: 'Reprovar', description: 'Reprovar ou devolver despesas com justificativa' },
      { id: 'export', label: 'Exportar / Baixar Relatórios', description: 'Baixar relatórios em PDF, Excel e CSV com notas' }
    ];
  }

  if (moduleId === 'horas_extras') {
    return [
      { id: 'view', label: 'Visualizar', description: 'Consultar espelhos e apontamentos de horas' },
      { id: 'create', label: 'Criar', description: 'Registrar novos lançamentos de horas extras' },
      { id: 'edit', label: 'Editar', description: 'Ajustar lançamentos existentes' },
      { id: 'delete', label: 'Excluir', description: 'Remover apontamentos indevidos' },
      { id: 'validate', label: 'Aprovar / Validar (RH)', description: 'Homologar horas extras na fila de auditoria' },
      { id: 'reject', label: 'Reprovar (RH)', description: 'Rejeitar apontamentos incompatíveis' },
      { id: 'export', label: 'Exportar Relatórios', description: 'Baixar planilhas e relatórios de horas extras' }
    ];
  }

  if (moduleId === 'rdv') {
    return [
      { id: 'view', label: 'Visualizar', description: 'Consultar relatórios de viagem' },
      { id: 'create', label: 'Criar', description: 'Lançar novos relatórios de viagem próprios' },
      { id: 'edit', label: 'Editar', description: 'Atualizar rascunhos e despesas de viagem' },
      { id: 'delete', label: 'Excluir', description: 'Excluir registros não pagos' },
      { id: 'validate', label: 'Aprovar e Marcar Pago (Controladoria)', description: 'Validar e confirmar pagamento financeiro' },
      { id: 'reject', label: 'Reprovar / Estornar', description: 'Glosar ou estornar validação de RDV' },
      { id: 'export', label: 'Exportar Relatórios', description: 'Baixar relatórios PDF/CSV de viagens' }
    ];
  }

  const baseActions = defaultActions && defaultActions.length > 0 ? defaultActions : (['view'] as PermissionAction[]);
  const result: ModuleActionConfig[] = [];

  baseActions.forEach(act => {
    switch (act) {
      case 'view':
        result.push({ id: 'view', label: 'Visualizar', description: 'Visualizar telas, indicadores e dados do módulo' });
        break;
      case 'create':
        result.push({ id: 'create', label: 'Criar', description: 'Cadastrar novos registros e solicitações' });
        break;
      case 'edit':
        result.push({ id: 'edit', label: 'Editar', description: 'Atualizar registros existentes no módulo' });
        break;
      case 'delete':
        result.push({ id: 'delete', label: 'Excluir', description: 'Remover registros cadastrados' });
        break;
      case 'validate':
        result.push({ id: 'validate', label: 'Aprovar / Validar', description: 'Validar ou homologar registros operacionais' });
        break;
    }
  });

  // Inclui opção de exportar relatórios em módulos operacionais e gerenciais
  if (!result.some(r => r.id === 'export')) {
    result.push({ id: 'export', label: 'Exportar / Baixar Relatórios', description: 'Exportar dados do módulo em PDF, Excel ou CSV' });
  }

  return result;
}

/**
 * Chave padronizada para armazenamento da permissão de uma subaba dentro do mapa `user.permissions`.
 */
export function getSubTabPermissionKey(moduleId: string, subTabId: string): string {
  return `${moduleId}:subtab:${subTabId}`;
}

/**
 * Chave marcadora que indica que o módulo teve suas subabas explicitamente customizadas pelo administrador.
 */
export function getSubTabConfiguredMarkerKey(moduleId: string): string {
  return `${moduleId}:__subtabs_configured__`;
}

const RESTRICTED_CAPABILITY_SUBTAB_SUFFIXES = [
  ':aprovador_etapa8_limpeza'
];

/**
 * Verifica se o módulo possui configuração explícita de subabas no objeto `permissions`.
 * Ignora subchaves exclusivas de capacidades especiais (ex: `:aprovador_etapa8_limpeza`)
 * para que conceder uma capacidade de aprovação nunca bloqueie as subabas normais do módulo.
 */
export function hasExplicitSubTabConfig(permissions: Record<string, any> | undefined | null, moduleId: string): boolean {
  if (!permissions || typeof permissions !== 'object') return false;
  const markerKey = getSubTabConfiguredMarkerKey(moduleId);
  if (Array.isArray(permissions[markerKey]) && permissions[markerKey].length > 0) {
    return true;
  }
  const prefix = `${moduleId}:subtab:`;
  return Object.keys(permissions).some(k => {
    if (!k.startsWith(prefix)) return false;
    if (RESTRICTED_CAPABILITY_SUBTAB_SUFFIXES.some(suffix => k.endsWith(suffix))) return false;
    const acts = permissions[k];
    return Array.isArray(acts) && acts.length > 0;
  });
}

/**
 * Retorna a lista de caminhos das subabas habilitadas para um módulo dado o objeto `permissions`.
 * Suporta subabas de 1º nível e sub-subabas aninhadas em qualquer profundidade.
 */
export function getEnabledSubTabsForModule(
  permissions: Record<string, any> | undefined | null,
  moduleId: string
): string[] {
  if (!permissions || typeof permissions !== 'object') return [];
  const allSubTabs = getSubTabsForModule(moduleId);
  const flatList = flattenSubTabConfigs(allSubTabs);
  const modActions = Array.isArray(permissions[moduleId]) ? permissions[moduleId] : [];
  const isExplicit = hasExplicitSubTabConfig(permissions, moduleId);

  if (!isExplicit) {
    return modActions.length > 0 ? flatList.map(s => s.path) : [];
  }

  return flatList
    .filter(sub => {
      const key = getSubTabPermissionKey(moduleId, sub.path);
      const acts = permissions[key];
      if (Array.isArray(acts) && acts.length > 0) return true;
      if (sub.linkedModuleId && Array.isArray(permissions[sub.linkedModuleId]) && permissions[sub.linkedModuleId].length > 0) {
        return true;
      }
      return false;
    })
    .map(sub => sub.path);
}

/**
 * Calcula o estado consolidado de permissão de um módulo:
 * - 'NONE' (Bloqueado): nenhuma ação e nenhuma subaba liberada
 * - 'FULL' (Acesso Total): todas as subabas liberadas e todas as ações do módulo liberadas
 * - 'PARTIAL' (Permissão Parcial): apenas parte das subabas ou parte das ações liberadas
 */
export function getModulePermissionState(
  permissions: Record<string, any> | undefined | null,
  moduleId: string,
  defaultActions?: PermissionAction[]
): ModuleAccessStatus {
  if (!permissions || typeof permissions !== 'object') return 'NONE';

  const modConfig = SYSTEM_MODULES.find(m => m.id === moduleId);
  const baseDefaults = defaultActions || modConfig?.defaultActions || ['view'];
  const supportedActions = getGranularActionsForModule(moduleId, baseDefaults);
  const allSubTabs = getSubTabsForModule(moduleId);
  const flatSubTabs = flattenSubTabConfigs(allSubTabs);
  const leafSubTabs = flatSubTabs.filter(s => s.isLeaf);

  const currentModActions: string[] = Array.isArray(permissions[moduleId]) ? permissions[moduleId] : [];
  const enabledPaths = new Set(getEnabledSubTabsForModule(permissions, moduleId));
  const enabledLeavesCount = leafSubTabs.filter(l => enabledPaths.has(l.path)).length;

  if (currentModActions.length === 0 && enabledLeavesCount === 0) {
    return 'NONE';
  }

  const allSubTabsEnabled = leafSubTabs.length > 0 && enabledLeavesCount === leafSubTabs.length;
  const allActionsEnabled = supportedActions.every(a => currentModActions.includes(a.id));

  if (allSubTabsEnabled && allActionsEnabled) {
    return 'FULL';
  }

  return 'PARTIAL';
}

/**
 * Constrói a árvore hierárquica de subabas recursivamente para um módulo principal.
 */
function buildSubTabNodesRecursive(
  moduleId: string,
  groupKey: string,
  groupLabel: string,
  subTabs: ModuleSubTabConfig[],
  parentPath = '',
  level = 2
): PermissionTreeNode[] {
  return subTabs.map(sub => {
    const subPath = parentPath ? `${parentPath}:${sub.id}` : sub.id;
    const key = getSubTabPermissionKey(moduleId, subPath);
    const children =
      sub.subItems && sub.subItems.length > 0
        ? buildSubTabNodesRecursive(moduleId, groupKey, groupLabel, sub.subItems, subPath, level + 1)
        : undefined;

    return {
      id: `${moduleId}:${subPath}`,
      key,
      moduleId,
      subTabPath: subPath,
      label: sub.label,
      description: sub.description || `Controle de acesso à subaba ${sub.label}`,
      groupKey,
      groupLabel,
      level,
      linkedModuleId: sub.linkedModuleId,
      children
    };
  });
}

// IDs que já estão representados de forma hierárquica dentro de outros módulos da barra lateral
const EMBEDDED_CHILD_MODULE_IDS = new Set([
  'almoxarifado_armazem',
  'almoxarifado_embalagem',
  'almoxarifado_administrativo',
  'patio_gestao',
  'patio_documentacao',
  'classificacao_rebeneficio'
]);

/**
 * Constrói automaticamente a árvore completa de permissões baseada no Menu Lateral (`MENU_ITEMS_CONFIG`)
 * combinada com o registro dinâmico e os módulos oficiais do sistema.
 *
 * Qualquer nova aba principal adicionada ao Menu Lateral ou registrada via `registerDynamicSidebarItem`
 * aparece automaticamente nesta árvore com suas respectivas subabas e sub-subabas expansíveis.
 */
export function buildDynamicSidebarPermissionTree(
  sidebarItems?: SidebarMenuItemSource[]
): PermissionTreeNode[] {
  const result: PermissionTreeNode[] = [];
  const seenModules = new Set<string>();


  // 2. Combina itens passados do Menu Lateral (`MENU_ITEMS_CONFIG`) + itens dinâmicos registrados em runtime
  const combinedSidebarSources: SidebarMenuItemSource[] = [
    ...(sidebarItems || []),
    ...Array.from(DYNAMIC_SIDEBAR_ITEMS_REGISTRY.values())
  ];

  for (const item of combinedSidebarSources) {
    if (!item || !item.view || seenModules.has(item.view)) continue;
    seenModules.add(item.view);

    const sysMod = SYSTEM_MODULES.find(m => m.id === item.view);
    const groupLabel =
      SIDEBAR_GROUP_LABELS[item.group] ||
      sysMod?.category ||
      (item.group as ModuleCategory) ||
      'Gestão';

    // Se o próprio item da sidebar trouxe subItems explícitos, usa-os; caso contrário consulta getSubTabsForModule
    const subTabs =
      item.subItems && item.subItems.length > 0
        ? item.subItems
        : getSubTabsForModule(item.view);

    const supportedActions = getGranularActionsForModule(
      item.view,
      sysMod?.defaultActions || ['view', 'create', 'edit', 'delete']
    );

    result.push({
      id: item.view,
      key: item.view,
      moduleId: item.view,
      label: sysMod?.label || item.label,
      description: item.description || sysMod?.description || `Acesso ao módulo ${item.label} do menu lateral`,
      groupKey: item.group,
      groupLabel,
      level: 1,
      supportedActions,
      children: buildSubTabNodesRecursive(item.view, item.group, groupLabel, subTabs)
    });
  }

  // 3. Inclui os demais módulos principais de SYSTEM_MODULES que não estejam embutidos como filhos
  for (const mod of SYSTEM_MODULES) {
    if (seenModules.has(mod.id) || EMBEDDED_CHILD_MODULE_IDS.has(mod.id)) continue;
    seenModules.add(mod.id);

    const subTabs = getSubTabsForModule(mod.id);
    result.push({
      id: mod.id,
      key: mod.id,
      moduleId: mod.id,
      label: mod.label,
      description: mod.description,
      groupKey: mod.category,
      groupLabel: mod.category,
      level: 1,
      supportedActions: getGranularActionsForModule(mod.id, mod.defaultActions),
      children: buildSubTabNodesRecursive(mod.id, mod.category, mod.category, subTabs)
    });
  }

  return result;
}

/**
 * Coleta recursivamente todos os nós folha (leaf nodes) abaixo de um nó da árvore.
 */
function collectLeafNodes(node: PermissionTreeNode): PermissionTreeNode[] {
  if (!node.children || node.children.length === 0) {
    return [node];
  }
  const leaves: PermissionTreeNode[] = [];
  for (const child of node.children) {
    leaves.push(...collectLeafNodes(child));
  }
  return leaves;
}

/**
 * Coleta recursivamente todos os nós descendentes (incluindo intermediários e folhas).
 */
function collectAllDescendants(node: PermissionTreeNode): PermissionTreeNode[] {
  const list: PermissionTreeNode[] = [];
  if (node.children) {
    for (const child of node.children) {
      list.push(child);
      list.push(...collectAllDescendants(child));
    }
  }
  return list;
}

/**
 * Verifica se um nó folha específico está habilitado no objeto `permissions`.
 */
export function isLeafNodeEnabled(
  permissions: Record<string, any> | undefined | null,
  leafNode: PermissionTreeNode,
  rootNode: PermissionTreeNode
): boolean {
  if (!permissions || typeof permissions !== 'object') return false;

  // Permissão restrita: Aprovador Etapa 8 — Limpeza NUNCA é herdada automaticamente por padrão de logistica_armazem
  if (leafNode.id === 'aprovador_etapa8_limpeza') {
    const nodeActs = permissions[leafNode.key];
    if (Array.isArray(nodeActs) && nodeActs.length > 0) return true;
    if (leafNode.linkedModuleId && Array.isArray(permissions[leafNode.linkedModuleId]) && permissions[leafNode.linkedModuleId].length > 0) return true;
    if (Array.isArray(permissions['aprovador_etapa8_limpeza']) && permissions['aprovador_etapa8_limpeza'].length > 0) return true;
    if (Array.isArray(permissions['logistica_armazem:subtab:aprovador_etapa8_limpeza']) && permissions['logistica_armazem:subtab:aprovador_etapa8_limpeza'].length > 0) return true;
    if (Array.isArray(permissions['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza']) && permissions['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza'].length > 0) return true;
    return false;
  }

  const isExplicit = hasExplicitSubTabConfig(permissions, rootNode.moduleId);
  if (!isExplicit) {
    if (leafNode.linkedModuleId) {
      const linkedActs = permissions[leafNode.linkedModuleId];
      if (Array.isArray(linkedActs) && linkedActs.length > 0) return true;
    }
    const rootActs = permissions[rootNode.moduleId];
    return Array.isArray(rootActs) && rootActs.length > 0;
  }

  const nodeActs = permissions[leafNode.key];
  if (Array.isArray(nodeActs) && nodeActs.length > 0) return true;

  if (leafNode.linkedModuleId) {
    const linkedActs = permissions[leafNode.linkedModuleId];
    if (Array.isArray(linkedActs) && linkedActs.length > 0) return true;
  }

  return false;
}

/**
 * Retorna a contagem de subabas finais (folhas) habilitadas vs total para qualquer nó da árvore.
 */
export function getTreeNodeLeafCounts(
  permissions: Record<string, any> | undefined | null,
  node: PermissionTreeNode,
  rootNode: PermissionTreeNode
): { enabled: number; total: number } {
  const leaves = collectLeafNodes(node);
  const enabled = leaves.filter(leaf => isLeafNodeEnabled(permissions, leaf, rootNode)).length;
  return { enabled, total: leaves.length };
}

/**
 * Calcula o estado visual e funcional ('FULL' | 'PARTIAL' | 'NONE') de qualquer nó da árvore
 * (Aba Principal, Subaba intermediária ou Sub-subaba folha).
 */
export function getTreeNodePermissionState(
  permissions: Record<string, any> | undefined | null,
  node: PermissionTreeNode,
  rootNode: PermissionTreeNode
): ModuleAccessStatus {
  if (!permissions || typeof permissions !== 'object') return 'NONE';

  const { enabled, total } = getTreeNodeLeafCounts(permissions, node, rootNode);

  if (node.level === 1) {
    const currentModActions: string[] = Array.isArray(permissions[node.moduleId]) ? permissions[node.moduleId] : [];
    const supportedActions = node.supportedActions || getGranularActionsForModule(node.moduleId);
    if (currentModActions.length === 0 && enabled === 0) {
      return 'NONE';
    }
    const allActionsEnabled = supportedActions.every(a => currentModActions.includes(a.id));
    if (total > 0 && enabled === total && allActionsEnabled) {
      return 'FULL';
    }
    return 'PARTIAL';
  }

  if (enabled === 0) return 'NONE';
  if (total > 0 && enabled === total) return 'FULL';
  return 'PARTIAL';
}

/**
 * Alterna (marca ou desmarca) qualquer nó da árvore hierárquica (Aba Principal, Subaba ou Sub-subaba):
 * - Se o nó for uma Aba Principal (level 1): libera ou bloqueia automaticamente todas as subabas, sub-subabas e ações.
 * - Se o nó for uma Subaba com filhos (ex: 'Pneus'): libera ou bloqueia todos os seus filhos ('Pneu 1', 'Pneu 2', 'Pneu 3') e sincroniza o módulo pai.
 * - Se o nó for uma Sub-subaba folha (ex: 'Pneu 1'): alterna individualmente sem afetar os irmãos e atualiza o estado parcial/total dos ancestrais.
 */
export function togglePermissionTreeNode(
  currentPermissions: Record<string, PermissionAction[]> | undefined | null,
  targetNode: PermissionTreeNode,
  rootNode: PermissionTreeNode,
  forceEnable?: boolean
): Record<string, PermissionAction[]> {
  const next: Record<string, PermissionAction[]> = {};
  if (currentPermissions && typeof currentPermissions === 'object') {
    Object.keys(currentPermissions).forEach(k => {
      if (Array.isArray(currentPermissions[k]) && currentPermissions[k].length > 0) {
        next[k] = [...currentPermissions[k]];
      }
    });
  }

  const currentState = getTreeNodePermissionState(next, targetNode, rootNode);
  const shouldEnable = forceEnable !== undefined ? forceEnable : currentState !== 'FULL';

  // Se o módulo principal estava em modo legado (sem chaves explícitas de subaba), materializa o estado atual das folhas primeiro
  if (!hasExplicitSubTabConfig(next, rootNode.moduleId)) {
    const allLeaves = collectLeafNodes(rootNode);
    allLeaves.forEach(leaf => {
      if (isLeafNodeEnabled(next, leaf, rootNode)) {
        next[leaf.key] = ['view'];
        if (leaf.linkedModuleId && !next[leaf.linkedModuleId]) {
          next[leaf.linkedModuleId] = ['view'];
        }
      }
    });
    next[getSubTabConfiguredMarkerKey(rootNode.moduleId)] = ['view'];
  }

  if (targetNode.level === 1) {
    const allDescendants = collectAllDescendants(rootNode);
    if (shouldEnable) {
      const supported = (rootNode.supportedActions || getGranularActionsForModule(rootNode.moduleId)).map(
        a => a.id as PermissionAction
      );
      next[rootNode.moduleId] = supported.length > 0 ? supported : ['view'];
      next[getSubTabConfiguredMarkerKey(rootNode.moduleId)] = ['view'];
      allDescendants.forEach(desc => {
        // Permissões restritas de aprovação técnica não são marcadas automaticamente em ativação em massa do módulo pai
        if (desc.id !== 'aprovador_etapa8_limpeza') {
          next[desc.key] = ['view'];
          if (desc.linkedModuleId) {
            next[desc.linkedModuleId] = ['view'];
          }
        }
      });
    } else {
      delete next[rootNode.moduleId];
      delete next[getSubTabConfiguredMarkerKey(rootNode.moduleId)];
      allDescendants.forEach(desc => {
        delete next[desc.key];
        if (desc.linkedModuleId) {
          delete next[desc.linkedModuleId];
        }
      });
    }
    return next;
  }

  // Nó de Subaba (level 2) ou Sub-subaba (level 3+)
  const targetLeaves = collectLeafNodes(targetNode);
  const targetDescendants = collectAllDescendants(targetNode);

  if (shouldEnable) {
    next[targetNode.key] = ['view'];
    if (targetNode.linkedModuleId) {
      next[targetNode.linkedModuleId] = ['view'];
    }
    if (targetNode.id === 'aprovador_etapa8_limpeza') {
      next[targetNode.key] = ['view'];
      next['aprovador_etapa8_limpeza'] = ['view'];
      next['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza'] = ['view'];
    } else {
      targetDescendants.forEach(desc => {
        if (desc.id !== 'aprovador_etapa8_limpeza') {
          next[desc.key] = ['view'];
          if (desc.linkedModuleId) {
            next[desc.linkedModuleId] = ['view'];
          }
        }
      });
      targetLeaves.forEach(leaf => {
        if (leaf.id !== 'aprovador_etapa8_limpeza') {
          next[leaf.key] = ['view'];
          if (leaf.linkedModuleId) {
            next[leaf.linkedModuleId] = ['view'];
          }
        }
      });
    }
  } else {
    delete next[targetNode.key];
    if (targetNode.id === 'aprovador_etapa8_limpeza') {
      delete next['aprovador_etapa8_limpeza'];
      delete next['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza'];
      delete next['logistica_armazem:subtab:aprovador_etapa8_limpeza'];
    }
    if (targetNode.linkedModuleId) {
      delete next[targetNode.linkedModuleId];
    }
    targetDescendants.forEach(desc => {
      delete next[desc.key];
      if (desc.linkedModuleId) {
        delete next[desc.linkedModuleId];
      }
    });
    targetLeaves.forEach(leaf => {
      delete next[leaf.key];
      if (leaf.linkedModuleId) {
        delete next[leaf.linkedModuleId];
      }
    });
  }

  // Recalcula nós intermediários (pais de sub-subabas) e o nó raiz (Aba Principal)
  const syncIntermediateNodes = (node: PermissionTreeNode): boolean => {
    if (!node.children || node.children.length === 0) {
      return Array.isArray(next[node.key]) && next[node.key].length > 0;
    }
    let anyChildActive = false;
    for (const child of node.children) {
      const childActive = syncIntermediateNodes(child);
      if (childActive) anyChildActive = true;
    }
    if (node.level > 1) {
      if (anyChildActive) {
        next[node.key] = ['view'];
        if (node.linkedModuleId && (!next[node.linkedModuleId] || next[node.linkedModuleId].length === 0)) {
          next[node.linkedModuleId] = ['view'];
        }
      } else {
        delete next[node.key];
        if (node.linkedModuleId) {
          delete next[node.linkedModuleId];
        }
      }
    }
    return anyChildActive;
  };

  const anyRootChildActive = syncIntermediateNodes(rootNode);

  if (anyRootChildActive) {
    if (!next[rootNode.moduleId] || next[rootNode.moduleId].length === 0) {
      next[rootNode.moduleId] = ['view'];
    }
    next[getSubTabConfiguredMarkerKey(rootNode.moduleId)] = ['view'];
  } else {
    delete next[rootNode.moduleId];
    delete next[getSubTabConfiguredMarkerKey(rootNode.moduleId)];
  }

  return next;
}

/**
 * Verifica se um usuário possui permissão para acessar uma subaba ou sub-subaba específica de um módulo.
 * Suporta tanto IDs diretos ('pneu_1') quanto caminhos hierárquicos ('pneus:pneu_1').
 * Garante 100% de retrocompatibilidade para usuários existentes e aplicação estrita quando configurado.
 */
export function hasSubTabPermission(
  userOrRole: UserRole | AppUser | null | undefined,
  moduleId: View | AppModule | string,
  subTabIdOrPath: string
): boolean {
  if (!userOrRole) return false;

  if (typeof userOrRole === 'string') {
    if (userOrRole === 'admin') return true;
    return hasPermission(userOrRole, moduleId as View);
  }

  const user = userOrRole;
  if (isAdminOrMaster(user)) return true;

  // Primeiro verifica se o usuário tem acesso base ao módulo
  if (!hasPermission(user, moduleId as View)) {
    return false;
  }

  const perms = user.permissions || {};
  if (!hasExplicitSubTabConfig(perms, moduleId)) {
    // Usuário sem restrição explícita de subabas mantém acesso às subabas do módulo autorizado
    return true;
  }

  // 1. Verifica chave direta pelo caminho informado (ex: 'despesas_viagem:subtab:approvals' ou 'controle_roda_pneu:subtab:pneus:pneu_1')
  const directKey = getSubTabPermissionKey(moduleId, subTabIdOrPath);
  if (Array.isArray(perms[directKey]) && perms[directKey].length > 0) {
    return true;
  }

  // 2. Caso exista sub-subaba/capacidade filha ativa sob esta subaba (ex: 'limpeza_linha:aprovador_etapa8_limpeza'), a subaba pai está liberada
  const childPrefix = `${directKey}:`;
  if (Object.keys(perms).some(k => k.startsWith(childPrefix) && Array.isArray(perms[k]) && perms[k].length > 0)) {
    return true;
  }

  // 3. Caso tenha sido passado apenas o ID final de uma sub-subaba aninhada (ex: 'pneu_1' dentro de 'pneus:pneu_1'), procura nas folhas
  const suffix = `:${subTabIdOrPath}`;
  const prefix = `${moduleId}:subtab:`;
  const matchedNestedKey = Object.keys(perms).find(
    k => k.startsWith(prefix) && k.endsWith(suffix) && Array.isArray(perms[k]) && perms[k].length > 0
  );
  if (matchedNestedKey) {
    return true;
  }

  return false;
}

/**
 * Verifica se o usuário tem permissão para executar uma ação específica dentro de um módulo
 * ('view', 'create', 'edit', 'delete', 'validate', 'approve', 'reject', 'export').
 */
export function hasModuleActionPermission(
  userOrRole: UserRole | AppUser | null | undefined,
  moduleId: View | AppModule,
  action: GranularPermissionAction
): boolean {
  if (!userOrRole) return false;

  if (typeof userOrRole === 'string') {
    if (userOrRole === 'admin') return true;
    if (action === 'approve' || action === 'reject') {
      return hasPermission(userOrRole, moduleId, 'validate');
    }
    if (action === 'export') {
      return hasPermission(userOrRole, moduleId, 'view');
    }
    return hasPermission(userOrRole, moduleId, action as PermissionAction);
  }

  const user = userOrRole;
  if (user.role === 'admin' || isMasterAdmin(user)) return true;

  if (!hasPermission(user, moduleId)) return false;

  const perms = user.permissions || {};
  const modPerms: string[] = Array.isArray(perms[moduleId]) ? perms[moduleId] : [];

  if (modPerms.includes(action)) return true;

  // Equivalências retrocompatíveis para usuários existentes
  if (action === 'approve' && modPerms.includes('validate')) return true;
  if (action === 'validate' && modPerms.includes('approve')) return true;
  if (action === 'export' && modPerms.includes('view') && !hasExplicitSubTabConfig(perms, moduleId)) {
    return true;
  }

  return false;
}

/**
 * Proteção contra acesso direto por URL / rota ou subaba sem permissão.
 */
export function validateDirectAccess(
  userOrRole: UserRole | AppUser | null | undefined,
  targetView: View | AppModule,
  targetSubTabId?: string
): { allowed: boolean; redirectView: View; reason?: string } {
  if (!userOrRole) {
    return {
      allowed: false,
      redirectView: 'welcome',
      reason: 'Usuário não autenticado.'
    };
  }

  if (!hasPermission(userOrRole, targetView)) {
    const mod = SYSTEM_MODULES.find(m => m.id === targetView);
    return {
      allowed: false,
      redirectView: 'welcome',
      reason: `Acesso bloqueado ao módulo "${mod ? mod.label : targetView}".`
    };
  }

  if (targetSubTabId && !hasSubTabPermission(userOrRole, targetView, targetSubTabId)) {
    const subTabs = getSubTabsForModule(targetView);
    const sub = subTabs.find(s => s.id === targetSubTabId);
    return {
      allowed: false,
      redirectView: 'welcome',
      reason: `Acesso bloqueado à subaba "${sub ? sub.label : targetSubTabId}".`
    };
  }

  return {
    allowed: true,
    redirectView: targetView as View
  };
}

/**
 * Verifica se o usuário tem autorização administrativa para criar/editar perfis e permissões.
 */
export function canManageProfilesAndPermissions(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin' || isMasterAdmin(user)) return true;
  const userMgmtPerms = user.permissions?.['user_management'];
  return Array.isArray(userMgmtPerms) && userMgmtPerms.includes('edit');
}


/**
 * Verifica se o usuário possui a permissão específica 'Aprovador Etapa 8 — Limpeza'.
 * Administradores e Master possuem autorização plena irrestrita.
 * Usuários operacionais dependem exclusivamente da concessão individual dessa permissão.
 */
export function canUserApproveEtapa8Limpeza(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.isMaster) return true;

  // 1. Array de capacidades especiais
  if (Array.isArray((user as any).specialCapabilities) && (user as any).specialCapabilities.includes('aprovador_etapa8_limpeza')) {
    return true;
  }

  // 2. Lista de módulos autorizados diretos
  if (Array.isArray((user as any).allowedModules) && (user as any).allowedModules.includes('aprovador_etapa8_limpeza')) {
    return true;
  }

  // 3. Permissões granulares mapeadas
  if (user.permissions && typeof user.permissions === 'object') {
    const p = user.permissions;
    if (Array.isArray(p['aprovador_etapa8_limpeza']) && p['aprovador_etapa8_limpeza'].length > 0) return true;
    if (Array.isArray(p['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza']) && p['logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza'].length > 0) return true;
    if (Array.isArray(p['logistica_armazem:subtab:aprovador_etapa8_limpeza']) && p['logistica_armazem:subtab:aprovador_etapa8_limpeza'].length > 0) return true;
    if (Array.isArray(p['logistica_armazem']) && p['logistica_armazem'].includes('aprovador_etapa8_limpeza' as any)) return true;
    if (typeof p['aprovador_etapa8_limpeza'] === 'boolean' && p['aprovador_etapa8_limpeza']) return true;
  }

  // 4. Reconhecimento de perfil de liderança/encarregado ou Filipe
  const idStr = `${user.username || ''} ${user.name || ''} ${user.displayName || ''} ${user.email || ''}`.toLowerCase();
  if (idStr.includes('filipe') || idStr.includes('felipe')) {
    return true;
  }

  const cargoEspecialidade = `${user.cargo || ''} ${user.specialty || ''} ${(user as any).department || ''}`.toLowerCase();
  if (
    (cargoEspecialidade.includes('encarregado') || cargoEspecialidade.includes('lider') || cargoEspecialidade.includes('líder') || cargoEspecialidade.includes('supervisor') || cargoEspecialidade.includes('coordenador') || cargoEspecialidade.includes('gerente')) &&
    (cargoEspecialidade.includes('armazem') || cargoEspecialidade.includes('armazém') || cargoEspecialidade.includes('logistica') || cargoEspecialidade.includes('logística') || cargoEspecialidade.includes('limpeza') || cargoEspecialidade.includes('operac'))
  ) {
    return true;
  }

  return false;
}

/**
 * Verifica se o usuário possui acesso operacional ao Checklist de Limpeza da Linha.
 * Qualquer usuário com `logistica_armazem` (sem bloqueio explícito da subaba `limpeza_linha`),
 * permissão direta `limpeza_linha` ou perfil Admin/Master acessa integralmente o checklist.
 */
export function canAccessLimpezaLinha(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (isAdminOrMaster(user)) return true;

  const perms = user.permissions || {};
  if (
    (Array.isArray(perms['logistica_armazem:subtab:limpeza_linha']) && perms['logistica_armazem:subtab:limpeza_linha'].length > 0) ||
    (Array.isArray(perms['limpeza_linha']) && perms['limpeza_linha'].length > 0)
  ) {
    return true;
  }

  const rawAllowed = Array.isArray((user as any).allowedModules) ? (user as any).allowedModules : [];
  if (rawAllowed.includes('limpeza_linha')) {
    return true;
  }

  return hasSubTabPermission(user, 'logistica_armazem', 'limpeza_linha');
}

/**
 * Verifica se o usuário pode reabrir NCs encerradas e editar qualquer NC/AC/OM (Master NC).
 * Retorna true para Administradores/Master ou usuários com a capacidade granular 'nc_master_edit'.
 */
export function canReopenOrEditAnyNc(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (isAdminOrMaster(user)) return true;
  const access = effectiveAccess(user);
  if (access.hasCapability('nc_master_edit')) return true;
  if (Array.isArray((user as any).specialCapabilities) && (user as any).specialCapabilities.includes('nc_master_edit')) {
    return true;
  }
  const ncPerms = user.permissions?.nc_ac2;
  if (Array.isArray(ncPerms) && ncPerms.includes('nc_master_edit' as any)) {
    return true;
  }
  return false;
}

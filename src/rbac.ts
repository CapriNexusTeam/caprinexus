import { UserRole, View, AppModule, AppUser, PermissionAction } from './types';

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
    id: 'dashboard',
    label: 'Painel Gerencial',
    category: 'Gestão',
    description: 'Dashboard executivo consolidado com gráficos, KPIs e indicadores gerais de todos os setores',
    defaultActions: ['view']
  },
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
    id: 'rdv' as any,
    label: 'RDV — Relatório de Viagem',
    category: 'Operações Manutenção',
    description: 'Relatório de Viagem: controle operacional de deslocamentos e pagamentos',
    defaultActions: ['view', 'create', 'edit', 'delete', 'validate']
  },

  // --- OPERAÇÕES ---
  {
    id: 'boletim_producao',
    label: 'Registro Operacional',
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
    label: 'Checklist Portaria',
    category: 'Operações Balança',
    description: 'Inspeção de entrada, integridade externa, lacres e documentação básica do motorista',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_balanca',
    label: 'Checklist Balança',
    category: 'Operações Balança',
    description: 'Pesagem inicial/final, conformidade das bicas e liberação de pesagem',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_armazem',
    label: 'Checklist Armazém',
    category: 'Operações Balança',
    description: 'Inspeção interna do caminhão/contêiner, forração, pragas e doca de carregamento',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_qualidade',
    label: 'Checklist Qualidade',
    category: 'Operações Balança',
    description: 'Classificação preliminar, amostragem de café e validação do padrão sensorial',
    defaultActions: ['view', 'create', 'edit']
  },
  {
    id: 'patio_checklist_logistica',
    label: 'Checklist Logística',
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
    id: 'nc_ac',
    label: 'NC/AC',
    category: 'Operações Manutenção',
    description: 'Não Conformidades e Ações Corretivas com análise de causa raiz',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'nc_ac2',
    label: 'NC/AC 2 (Integrado)',
    category: 'Operações Manutenção',
    description: 'Gestão Integrada de Desvios, Ishikawa 6Ms, Pareto, Matriz FMEA e Plano de Ação 5W2H',
    defaultActions: ['view', 'create', 'edit', 'delete']
  },
  {
    id: 'plano_acao',
    label: 'Plano de Ação (5W2H)',
    category: 'Operações Manutenção',
    description: 'Matriz 5W2H para projetos de melhoria, prazos e responsáveis',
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
  {
    id: 'notifications',
    label: 'Notificações e Alertas',
    category: 'Administração',
    description: 'Central de monitoramento de alertas e notificações operacionais',
    defaultActions: ['view', 'edit', 'delete']
  }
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
    'dashboard',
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
    'almoxarifado_armazem',
    'almoxarifado_embalagem',
    'almoxarifado_administrativo',
    'ordens_servico',
    'fog',
    'inventario_patrimonial',
    'nc_ac',
    'nc_ac2',
    'plano_acao',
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
    'dashboard',
    'nuvem_ideias',
    'almoxarifado',
    'almoxarifado_armazem',
    'almoxarifado_embalagem',
    'almoxarifado_administrativo',
    'ordens_servico',
    'fog',
    'inventario_patrimonial',
    'plano_acao',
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
    'dashboard',
    'nuvem_ideias',
    'avaliacao_desempenho',
    'nc_ac',
    'nc_ac2',
    'plano_acao',
    'controle_goteiras',
    'fog',
    'welcome',
    'new_ticket',
    'my_tickets'
  ],
  control: [
    'dashboard',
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
    'dashboard',
    'nuvem_ideias',
    'ordens_servico',
    'nc_ac',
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

  const currentRole = typeof userOrRole === 'object' ? userOrRole?.role : userOrRole;

  // Perfil Portaria opera sob o fluxo sequencial unificado de Pátio e Logística
  if (currentRole === 'portaria' && viewOrModule === 'patio_gestao') {
    return false;
  }

  // Notificações e Tela de Boas-Vindas são universalmente acessíveis a qualquer usuário autenticado
  if (viewOrModule === 'notifications' || viewOrModule === 'welcome') return true;

  // Acesso à área "em_revisao" é configurável na Gestão de Usuários e liberado para administradores
  if (viewOrModule === 'em_revisao') {
    if (typeof userOrRole === 'object' && userOrRole) {
      if (userOrRole.role === 'admin') return true;
      const perms = userOrRole.permissions || {};
      const revPerms = perms['em_revisao'];
      if (Array.isArray(revPerms) && (revPerms.includes('view') || revPerms.length > 0)) return true;
      const ident = (userOrRole.username || userOrRole.email || '').toLowerCase().trim();
      return ident === 'wilianjcr' || ident.startsWith('wilianjcr@') || ident.includes('pedro.silverio') || ident.includes('pedro.silvério');
    }
    return false;
  }

  // If passed an AppUser object
  if (typeof userOrRole === 'object') {
    const user = userOrRole;
    if (!user.role) return false;

    // Admin has full access
    if (user.role === 'admin') return true;

    // Custom granular permissions enabled (respeita estritamente o que foi ou não selecionado)
    if (user.useCustomPermissions || (user.permissions !== undefined && user.permissions !== null)) {
      const perms = user.permissions || {};

      // Almoxarifado: Se verificar o portal 'almoxarifado', tem acesso se possuir acesso a qualquer um dos três
      if (viewOrModule === 'almoxarifado') {
        const hasAnyAlmox = 
          (perms['almoxarifado'] && perms['almoxarifado'].length > 0) ||
          (perms['almoxarifado_armazem'] && perms['almoxarifado_armazem'].length > 0) ||
          (perms['almoxarifado_embalagem'] && perms['almoxarifado_embalagem'].length > 0) ||
          (perms['almoxarifado_administrativo'] && perms['almoxarifado_administrativo'].length > 0);
        if (hasAnyAlmox) return true;
      }

      // Se usuário legado possui permissão no catálogo geral 'almoxarifado', mapeia apenas para 'almoxarifado_armazem'
      if (viewOrModule === 'almoxarifado_armazem' && (!perms['almoxarifado_armazem'] || perms['almoxarifado_armazem'].length === 0)) {
        if (perms['almoxarifado'] && perms['almoxarifado'].length > 0) {
          if (!action) return true;
          return perms['almoxarifado'].includes(action);
        }
      }

      const modulePerms = perms[viewOrModule];
      if (!modulePerms || !Array.isArray(modulePerms) || modulePerms.length === 0) {
        return false;
      }

      if (action) {
        return modulePerms.includes(action);
      }
      // If checking general view/access, has access if has 'view' or any action
      return modulePerms.includes('view') || modulePerms.length > 0;
    }

    // Default to role permissions
    const allowed = ROLE_DEFAULT_PERMISSIONS[user.role] || [];
    if ((viewOrModule === 'patio_logistica' || viewOrModule === 'controle_lotes' || viewOrModule === 'calculadora_paletizacao') && allowed.includes('logistica_balanca')) {
      return true;
    }
    if (!allowed.includes(viewOrModule)) return false;
    if (action && ((user.role === 'requester' && action === 'delete') || action === 'validate')) {
      return false;
    }
    return true;
  }

  // If passed a simple UserRole string
  const role = userOrRole;
  if (role === 'admin') return true;

  const allowed = ROLE_DEFAULT_PERMISSIONS[role] || [];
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
 * Validação exclusiva do usuário ADM Master / Master Admin (Wilianjcr).
 * Apenas o Administrador Master possui autorização para ações de controle irrestrito,
 * como alternar e definir o status de sugestões (Pendente ↔ Aplicado) em todo o sistema.
 */
export function isMasterAdmin(userOrIdent?: any): boolean {
  if (!userOrIdent) return false;
  if (typeof userOrIdent === 'string') {
    const clean = userOrIdent.toLowerCase().trim();
    return (
      clean === 'wilianjcr' ||
      clean === 'wilian' ||
      clean.includes('wilian') ||
      clean === 'master_wilian_admin' ||
      clean.startsWith('wilianjcr@') ||
      clean === 'wilian@capricorniocoffees.com.br' ||
      clean === 'master' ||
      clean === 'adm master' ||
      clean === 'admin master'
    );
  }
  const id = (userOrIdent.id || '').toLowerCase().trim();
  const username = (userOrIdent.username || '').toLowerCase().trim();
  const email = (userOrIdent.email || '').toLowerCase().trim();
  const name = (userOrIdent.name || userOrIdent.displayName || '').toLowerCase().trim();
  return (
    id === 'master_wilian_admin' ||
    username === 'wilianjcr' ||
    username.includes('wilian') ||
    email === 'wilian@capricorniocoffees.com.br' ||
    email.startsWith('wilianjcr@') ||
    email.includes('wilian') ||
    name.includes('wilian') ||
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
  return isControladoria(userOrRole);
}

/**
 * Validação de permissão estrita para validar pagamento de RDVs (marcar como Pago ou estornar).
 * Restrito à Controladoria e perfis autorizados com 'validate'.
 */
export function canValidateRdvPayment(userOrRole: UserRole | AppUser | null | undefined): boolean {
  return isControladoria(userOrRole);
}

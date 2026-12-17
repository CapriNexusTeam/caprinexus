// src/constants/navigationConfig.ts
// Configuração declarativa central e canônica da navegação e permissões do CAPRI NEXUS.
// Alimenta a Sidebar Desktop, Sidebar Mobile / menu hambúrguer, F6, Route Guards e Gestão de Usuários.

export interface NavigationSpecialCapability {
  id: string;
  label: string;
  description?: string;
}

export const SPECIAL_CAPABILITIES: NavigationSpecialCapability[] = [
  {
    id: 'rdv_validar_pagamento',
    label: 'Validar Pagamento no RDV',
    description: 'Permissão para conferência e liquidação financeira dos Relatórios de Viagem'
  },
  {
    id: 'he_aprovar',
    label: 'Aprovar Horas Extras',
    description: 'Permissão de validação e aprovação operacional de jornadas extraordinárias'
  },
  {
    id: 'despesas_viagem_viajante',
    label: 'Viajante — Despesas de Viagem',
    description: 'Permite criar, editar e enviar seus próprios relatórios de despesas de viagem (RDVs) e anexar comprovantes'
  },
  {
    id: 'despesas_aprovar',
    label: 'Conferência Financeira — Despesas de Viagem',
    description: 'Permite acessar a Mesa de Conferência, conferir, aprovar, glosar ou devolver relatórios de despesas e adiantamentos'
  },
  {
    id: 'aprovador_etapa8_limpeza',
    label: 'Aprovador Etapa 8 — Limpeza',
    description: 'Permite emitir parecer técnico e aprovar ou solicitar correção na Etapa 8 da Limpeza da Linha'
  },
  {
    id: 'nc_master_edit',
    label: 'REABRIR E EDITAR NC (MASTER NC)',
    description: 'Permite reabrir ocorrências encerradas e editar dados de qualquer NC, AC ou OM, atuando como Master NC'
  }
];

export interface NavigationItemConfig {
  id: string;                      // Identificador técnico estável (ex: 'necessidade_compra', 'rdv')
  aliases?: string[];              // Identificadores técnicos legados retrocompatíveis
  label: string;                   // Rótulo visível na interface (sem '&')
  group: NavigationGroupKey;       // Chave do grupo funcional
  groupLabel: string;              // Nome visível do grupo
  parentId?: string;               // ID do módulo pai para hierarquias (ex: almoxarifados)
  route: string;                   // Rota canônica (/view)
  order: number;                   // Ordem de apresentação dentro do grupo
  iconName: string;                // Nome do ícone Lucide
  permissionNode: boolean;         // true: módulo liberável na Gestão de Usuários; false: rota interna
  specialCapabilities?: NavigationSpecialCapability[]; // Capacidades especiais de negócio
}

export type NavigationGroupKey =
  | 'gestao'
  | 'operacoes_armazem'
  | 'operacoes_classificacao'
  | 'operacoes_balanca'
  | 'checklists_acesso'
  | 'manutencao'
  | 'admin';

export interface NavigationGroupConfig {
  key: NavigationGroupKey;
  label: string;
  order: number;
}

export const NAVIGATION_GROUPS: NavigationGroupConfig[] = [
  { key: 'gestao', label: 'Gestão', order: 1 },
  { key: 'operacoes_armazem', label: 'Operações Armazém', order: 2 },
  { key: 'operacoes_classificacao', label: 'Operações Classificação', order: 3 },
  { key: 'operacoes_balanca', label: 'Operações Balança', order: 4 },
  { key: 'checklists_acesso', label: 'Checklists de Acesso', order: 5 },
  { key: 'manutencao', label: 'Operações Manutenção', order: 6 },
  { key: 'admin', label: 'Administração', order: 7 }
];

export const NAVIGATION_CONFIG: NavigationItemConfig[] = [
  // --- GESTÃO ---
  {
    id: 'absenteismo',
    label: 'Absenteísmo e RH',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/absenteismo',
    order: 1,
    iconName: 'Users',
    permissionNode: true
  },
  {
    id: 'cadastro_colaboradores',
    aliases: ['colaboradores'],
    label: 'Cadastro de Colaboradores',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/colaboradores',
    order: 2,
    iconName: 'UserCheck',
    permissionNode: true
  },
  {
    id: 'horas_extras',
    label: 'Horas Extras',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/horas_extras',
    order: 3,
    iconName: 'Clock',
    permissionNode: true,
    specialCapabilities: [
      { id: 'he_aprovar', label: 'Aprovar Horas Extras', description: 'Autorização para gestores deferirem apontamentos de HE' }
    ]
  },
  {
    id: 'nuvem_ideias',
    label: 'Nuvem de Ideias',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/nuvem_ideias',
    order: 4,
    iconName: 'Lightbulb',
    permissionNode: true
  },
  {
    id: 'avaliacao_desempenho',
    label: 'Avaliação de Desempenho',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/avaliacao_desempenho',
    order: 5,
    iconName: 'Sparkles',
    permissionNode: true
  },
  {
    id: 'despesas_viagem',
    aliases: ['despesas-viagem'],
    label: 'Despesas de Viagem',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/despesas-viagem',
    order: 6,
    iconName: 'DollarSign',
    permissionNode: true,
    specialCapabilities: [
      { id: 'despesas_viagem_viajante', label: 'Viajante — Despesas de Viagem', description: 'Permite lançar e gerenciar apenas os próprios RDVs e despesas de viagem' },
      { id: 'despesas_aprovar', label: 'Conferência Financeira — Despesas de Viagem', description: 'Autorização financeira para conferência, glosa e aprovação de reembolsos' }
    ]
  },
  {
    id: 'projects',
    aliases: ['projetos', 'projetos_melhoria', 'projetos-melhoria'],
    label: 'Projetos e Melhoria Contínua',
    group: 'gestao',
    groupLabel: 'Gestão',
    route: '/projects',
    order: 7,
    iconName: 'Target',
    permissionNode: true
  },

  // --- OPERAÇÕES ARMAZÉM ---
  {
    id: 'boletim_producao',
    aliases: ['boletim_diario', 'boletim-diario', 'boletim'],
    label: 'Boletim Diário',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/boletim_producao',
    order: 1,
    iconName: 'FileSpreadsheet',
    permissionNode: true
  },
  {
    id: 'movimentacao_carga',
    label: 'Movimentação de Carga',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/movimentacao_carga',
    order: 2,
    iconName: 'Truck',
    permissionNode: true
  },
  {
    id: 'cafe_terceiros',
    label: 'Café de Terceiros',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/cafe_terceiros',
    order: 3,
    iconName: 'Layers',
    permissionNode: true
  },
  {
    id: 'logistica_armazem',
    label: 'Logística Armazém',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/logistica_armazem',
    order: 4,
    iconName: 'Warehouse',
    permissionNode: true,
    specialCapabilities: [
      {
        id: 'aprovador_etapa8_limpeza',
        label: 'Aprovador Etapa 8 — Limpeza',
        description: 'Permite emitir parecer técnico e aprovar ou solicitar correção na Etapa 8 da Limpeza da Linha'
      }
    ]
  },
  {
    id: 'consumo_glp',
    label: 'Consumo de Gás GLP',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/consumo_glp',
    order: 5,
    iconName: 'Flame',
    permissionNode: true
  },
  {
    id: 'produtividade_operacional',
    label: 'Registro Operacional (Produtividade)',
    group: 'operacoes_armazem',
    groupLabel: 'Operações Armazém',
    route: '/produtividade_operacional',
    order: 6,
    iconName: 'TrendingUp',
    permissionNode: true
  },

  // --- OPERAÇÕES CLASSIFICAÇÃO ---
  {
    id: 'classificacao_registro',
    label: 'Registro Operacional (Classificação)',
    group: 'operacoes_classificacao',
    groupLabel: 'Operações Classificação',
    route: '/classificacao_registro',
    order: 1,
    iconName: 'SlidersHorizontal',
    permissionNode: true
  },
  {
    id: 'classificacao_fila',
    aliases: ['fila_maquina', 'fila_maquinacao', 'maquinacao'],
    label: 'Fila de Maquinação',
    group: 'operacoes_classificacao',
    groupLabel: 'Operações Classificação',
    route: '/classificacao_fila',
    order: 2,
    iconName: 'Layers',
    permissionNode: true
  },
  {
    id: 'classificacao_necessidade_compra',
    aliases: ['necessidade_compra', 'necessidade-compra'],
    label: 'Necessidade de Compra',
    group: 'operacoes_classificacao',
    groupLabel: 'Operações Classificação',
    route: '/classificacao_necessidade_compra',
    order: 3,
    iconName: 'ShoppingCart',
    permissionNode: true
  },

  // --- OPERAÇÕES BALANÇA ---
  {
    id: 'controle_lotes',
    label: 'Controle de Lotes',
    group: 'operacoes_balanca',
    groupLabel: 'Operações Balança',
    route: '/controle_lotes',
    order: 1,
    iconName: 'Scale',
    permissionNode: true
  },
  {
    id: 'calculadora_paletizacao',
    label: 'Calculadora de Paletização',
    group: 'operacoes_balanca',
    groupLabel: 'Operações Balança',
    route: '/calculadora_paletizacao',
    order: 2,
    iconName: 'Box',
    permissionNode: true
  },
  {
    id: 'patio_logistica',
    aliases: ['patio-logistica', 'capriflow'],
    label: 'Pátio e Logística (CapriFlow)',
    group: 'operacoes_balanca',
    groupLabel: 'Operações Balança',
    route: '/patio_logistica',
    order: 3,
    iconName: 'Truck',
    permissionNode: true
  },
  {
    id: 'patio_documentacao',
    aliases: ['documentacao', 'documentacao_embarque', 'patio-documentacao'],
    label: 'Documentação de Embarque',
    group: 'operacoes_balanca',
    groupLabel: 'Operações Balança',
    route: '/patio_logistica?tab=documentacao',
    order: 4,
    iconName: 'FileText',
    permissionNode: true
  },

  // --- CHECKLISTS DE ACESSO ---
  {
    id: 'patio_checklist_portaria',
    aliases: ['portaria', 'patio_portaria', 'checklist_portaria', 'patio-checklist-portaria'],
    label: 'Checklist da Portaria',
    group: 'checklists_acesso',
    groupLabel: 'Checklists de Acesso',
    route: '/patio_logistica?tab=checklists&cargo=portaria',
    order: 1,
    iconName: 'ShieldCheck',
    permissionNode: true
  },
  {
    id: 'patio_checklist_logistica',
    aliases: ['logistica', 'patio_logistica_chk', 'checklist_logistica', 'patio-checklist-logistica'],
    label: 'Checklist da Logística',
    group: 'checklists_acesso',
    groupLabel: 'Checklists de Acesso',
    route: '/patio_logistica?tab=checklists&cargo=logistica',
    order: 2,
    iconName: 'ShieldCheck',
    permissionNode: true
  },
  {
    id: 'patio_checklist_qualidade',
    aliases: ['qualidade', 'patio_qualidade', 'checklist_qualidade', 'patio-checklist-qualidade'],
    label: 'Checklist da Qualidade',
    group: 'checklists_acesso',
    groupLabel: 'Checklists de Acesso',
    route: '/patio_logistica?tab=checklists&cargo=qualidade',
    order: 3,
    iconName: 'ShieldCheck',
    permissionNode: true
  },
  {
    id: 'patio_checklist_armazem',
    aliases: ['armazem', 'patio_armazem', 'checklist_armazem', 'patio-checklist-armazem'],
    label: 'Checklist do Armazém',
    group: 'checklists_acesso',
    groupLabel: 'Checklists de Acesso',
    route: '/patio_logistica?tab=checklists&cargo=armazem',
    order: 4,
    iconName: 'ShieldCheck',
    permissionNode: true
  },
  {
    id: 'patio_checklist_balanca',
    aliases: ['balanca', 'patio_balanca', 'checklist_balanca', 'patio-checklist-balanca'],
    label: 'Checklist da Balança',
    group: 'checklists_acesso',
    groupLabel: 'Checklists de Acesso',
    route: '/patio_logistica?tab=checklists&cargo=balanca',
    order: 5,
    iconName: 'ShieldCheck',
    permissionNode: true
  },

  // --- OPERAÇÕES MANUTENÇÃO ---
  {
    id: 'almoxarifado',
    label: 'Almoxarifado',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/almoxarifado',
    order: 1,
    iconName: 'Boxes',
    permissionNode: true
  },
  {
    id: 'almoxarifado_armazem',
    label: 'Almoxarifado do Armazém',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    parentId: 'almoxarifado',
    route: '/almoxarifado',
    order: 2,
    iconName: 'Boxes',
    permissionNode: true
  },
  {
    id: 'almoxarifado_embalagem',
    label: 'Almoxarifado Embalagem',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    parentId: 'almoxarifado',
    route: '/almoxarifado',
    order: 3,
    iconName: 'Boxes',
    permissionNode: true
  },
  {
    id: 'almoxarifado_administrativo',
    label: 'Almoxarifado Administrativo',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    parentId: 'almoxarifado',
    route: '/almoxarifado',
    order: 4,
    iconName: 'Boxes',
    permissionNode: true
  },
  {
    id: 'ordens_servico',
    aliases: ['os', 'manutencao', 'om', 'ordem_manutencao'],
    label: 'Ordem de Serviço',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/ordens_servico',
    order: 5,
    iconName: 'Wrench',
    permissionNode: true
  },
  {
    id: 'inventario_patrimonial',
    aliases: ['patrimonio'],
    label: 'Registro Patrimonial',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/inventario_patrimonial',
    order: 6,
    iconName: 'Building2',
    permissionNode: true
  },
  {
    id: 'fog',
    aliases: ['termonebulizacao'],
    label: 'Termonebulização',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/fog',
    order: 7,
    iconName: 'Bug',
    permissionNode: true
  },
  {
    id: 'nc_ac2',
    aliases: ['nc_ac', 'plano_acao', '5w2h', 'om', 'oportunidade_melhoria', 'nc_om'],
    label: 'NC/AC E OM',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/nc_ac2',
    order: 8,
    iconName: 'ClipboardCheck',
    permissionNode: true
  },
  {
    id: 'controle_goteiras',
    aliases: ['goteiras', 'pluviometria'],
    label: 'Pluviometria e Goteiras',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/controle_goteiras',
    order: 11,
    iconName: 'CloudRain',
    permissionNode: true
  },
  {
    id: 'rdv',
    label: 'RDV — Relatório de Viagem',
    group: 'manutencao',
    groupLabel: 'Operações Manutenção',
    route: '/rdv',
    order: 12,
    iconName: 'Car',
    permissionNode: true,
    specialCapabilities: [
      {
        id: 'rdv_validar_pagamento',
        label: 'Validar Pagamento',
        description: 'Capacidade executiva para validação e conciliação de pagamentos do RDV'
      }
    ]
  },

  // --- ADMINISTRAÇÃO ---
  {
    id: 'user_management',
    label: 'Usuários e Permissões',
    group: 'admin',
    groupLabel: 'Administração',
    route: '/user_management',
    order: 1,
    iconName: 'Users',
    permissionNode: true
  },
  {
    id: 'auditing',
    label: 'Log do Sistema',
    group: 'admin',
    groupLabel: 'Administração',
    route: '/auditing',
    order: 2,
    iconName: 'Shield',
    permissionNode: true
  },
  {
    id: 'backup',
    label: 'Backup e Restauração do Sistema',
    group: 'admin',
    groupLabel: 'Administração',
    route: '/backup',
    order: 3,
    iconName: 'Database',
    permissionNode: true
  },
  {
    id: 'em_revisao',
    aliases: ['revisao'],
    label: 'Em Revisão',
    group: 'admin',
    groupLabel: 'Administração',
    route: '/em_revisao',
    order: 4,
    iconName: 'Eye',
    permissionNode: true
  }
];

/**
 * Normaliza qualquer ID de módulo ou rota para o ID canônico de NAVIGATION_CONFIG.
 */
export function normalizeNavigationId(idOrRoute: string): string {
  if (!idOrRoute) return '';
  const clean = idOrRoute.replace(/^\//, '').toLowerCase().trim();
  const directMatch = NAVIGATION_CONFIG.find(item => item.id.toLowerCase() === clean);
  if (directMatch) return directMatch.id;

  const aliasMatch = NAVIGATION_CONFIG.find(item =>
    item.aliases?.some(a => a.toLowerCase() === clean) ||
    item.route.replace(/^\//, '').toLowerCase() === clean
  );
  if (aliasMatch) return aliasMatch.id;

  return clean;
}

/**
 * Retorna todos os módulos liberáveis para configuração na Gestão de Usuários.
 */
export function getPermissionNodes(): NavigationItemConfig[] {
  return NAVIGATION_CONFIG.filter(item => item.permissionNode);
}

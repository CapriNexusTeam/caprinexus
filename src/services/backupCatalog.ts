// src/services/backupCatalog.ts
// Catálogo Único e Compartilhado de Fontes de Dados para Backup e Restauração Integral do CAPRI NEXUS

export interface BackupCollectionDefinition {
  key: string;
  label: string;
  category: 'Operações' | 'Manutenção e Qualidade' | 'Gestão' | 'Administração e Segurança';
  description: string;
  isSql?: boolean;
  sqlTable?: string;
  containsMediaReferences?: boolean;
}

export const BACKUP_COLLECTIONS_CATALOG: BackupCollectionDefinition[] = [
  // --- OPERAÇÕES ---
  {
    key: 'boletim_producao',
    label: 'Registro Operacional (Turso SQL)',
    category: 'Operações',
    description: 'Apontamento de lotes, rebenefício, repasse e rendimento de café',
    isSql: true,
    sqlTable: 'boletim_producao'
  },
  {
    key: 'guias',
    label: 'Guias da Balança',
    category: 'Operações',
    description: 'Entrada, saída e pesagem de caminhões e sacarias'
  },
  {
    key: 'patio_logistica',
    label: 'Pátio e Logística',
    category: 'Operações',
    description: 'Controle de pátio, agendamentos e expedições'
  },
  {
    key: 'produtividade_operacional',
    label: 'Produtividade Operacional',
    category: 'Operações',
    description: 'Apontamentos de produtividade por equipe e turno'
  },
  {
    key: 'logistica_balanca',
    label: 'Logística da Balança',
    category: 'Operações',
    description: 'Registros integrados da balança rodoviária'
  },
  {
    key: 'controle_lotes_balanca',
    label: 'Controle de Lotes da Balança',
    category: 'Operações',
    description: 'Rastreabilidade de lotes pesados'
  },
  {
    key: 'movimentacao_carga',
    label: 'Movimentação de Carga',
    category: 'Operações',
    description: 'Cargas e descargas de sacaria e big bags'
  },
  {
    key: 'cafe_terceiros',
    label: 'Café de Terceiros',
    category: 'Operações',
    description: 'Lotes sob custódia de produtores parceiros'
  },
  {
    key: 'consumo_glp',
    label: 'Consumo de GLP',
    category: 'Operações',
    description: 'Monitoramento de abastecimento das empilhadeiras'
  },
  {
    key: 'fog',
    label: 'Termonebulização (FOG)',
    category: 'Operações',
    description: 'Monitoramento de pragas e aplicações fitossanitárias'
  },
  {
    key: 'controle_goteiras',
    label: 'Controle de Goteiras e Pluviometria',
    category: 'Operações',
    description: 'Mapeamento de telhado e chuvas no armazém'
  },

  // --- MANUTENÇÃO E QUALIDADE ---
  {
    key: 'ordens_servico',
    label: 'Ordens de Serviço (O.S)',
    category: 'Manutenção e Qualidade',
    description: 'Ordens de serviço de manutenção corretiva e preventiva com histórico e peças',
    containsMediaReferences: true
  },
  {
    key: 'tickets',
    label: 'Tickets de Manutenção (Legado)',
    category: 'Manutenção e Qualidade',
    description: 'Registros legados de chamados'
  },
  {
    key: 'capricornio_assets',
    label: 'Ativos e Máquinas Industriais (Legado)',
    category: 'Manutenção e Qualidade',
    description: 'Cadastro inicial de máquinas industriais'
  },
  {
    key: 'inventario_patrimonial',
    label: 'Inventário Patrimonial e Ativos',
    category: 'Manutenção e Qualidade',
    description: 'Ativos físicos, tags patrimoniais, setores e histórico de manutenção',
    containsMediaReferences: true
  },
  {
    key: 'manutencao_preventivas',
    label: 'Planos Preventivos',
    category: 'Manutenção e Qualidade',
    description: 'Cronogramas e periodicidades de manutenção preventiva'
  },
  {
    key: 'maintenancePlans',
    label: 'Planos de Manutenção (Legado)',
    category: 'Manutenção e Qualidade',
    description: 'Planos preventivos legados'
  },
  {
    key: '_configuracoes',
    label: 'Configurações de Sequenciamento',
    category: 'Manutenção e Qualidade',
    description: 'Controle de sequência numérica de Ordens de Serviço'
  },
  {
    key: 'configuracoes_sistema',
    label: 'Configurações do Sistema CMMS',
    category: 'Manutenção e Qualidade',
    description: 'Tipos de manutenção cadastrados e parâmetros operacionais'
  },
  {
    key: 'almoxarifado_itens',
    label: 'Almoxarifado - Itens e Peças',
    category: 'Manutenção e Qualidade',
    description: 'Estoque físico dos três almoxarifados (Armazém, Embalagem e Administrativo)'
  },
  {
    key: 'almoxarifado_movimentacoes',
    label: 'Almoxarifado - Kardex / Movimentações',
    category: 'Manutenção e Qualidade',
    description: 'Histórico de entradas, saídas, baixas de O.S e estornos'
  },
  {
    key: 'almoxarifado_solicitacoes',
    label: 'Almoxarifado - Requisições de Compra',
    category: 'Manutenção e Qualidade',
    description: 'Solicitações e pedidos de reposição'
  },
  {
    key: 'almoxarifado_config',
    label: 'Almoxarifado - Configurações e Categorias',
    category: 'Manutenção e Qualidade',
    description: 'Categorias, localizações físicas e fornecedores cadastrados'
  },
  {
    key: 'inventory',
    label: 'Inventário Almoxarifado (Legado)',
    category: 'Manutenção e Qualidade',
    description: 'Estoque legado antes da migração unificada'
  },
  {
    key: 'nc_ac2_records',
    label: 'NC/AC 2 Integrada (SGQ)',
    category: 'Manutenção e Qualidade',
    description: 'Não conformidades integradas com Ishikawa, 5 Porquês, 5W2H e eficácia',
    containsMediaReferences: true
  },
  {
    key: 'nc_ac_records',
    label: 'Não Conformidades (Legado SGQ)',
    category: 'Manutenção e Qualidade',
    description: 'Tratativa de desvios legada e relatórios F06'
  },
  {
    key: 'plano_acao',
    label: 'Planos de Ação 5W2H',
    category: 'Manutenção e Qualidade',
    description: 'Projetos e planos de ação para melhorias'
  },

  // --- GESTÃO E RH ---
  {
    key: 'users',
    label: 'Colaboradores e Contas',
    category: 'Gestão',
    description: 'Cadastro de usuários, permissões e status'
  },
  {
    key: 'horas_extras',
    label: 'Horas Extras - Lançamentos',
    category: 'Gestão',
    description: 'Apontamentos de jornadas adicionais'
  },
  {
    key: 'horas_extras_colaboradores',
    label: 'Horas Extras - Cadastro de Colaboradores',
    category: 'Gestão',
    description: 'Tabela de equipe habilitada para hora extra'
  },
  {
    key: 'absenteismo_registros',
    label: 'Absenteísmo e Presença',
    category: 'Gestão',
    description: 'Controle de atestados, faltas e ocorrências de equipe'
  },
  {
    key: 'nuvem_ideias',
    label: 'Nuvem de Ideias',
    category: 'Gestão',
    description: 'Propostas de melhoria contínua'
  },
  {
    key: 'avaliacao_desempenho',
    label: 'Avaliação de Desempenho',
    category: 'Gestão',
    description: 'Ciclos de avaliação de competências'
  },

  // --- ADMINISTRAÇÃO E SEGURANÇA ---
  {
    key: 'auditLogs',
    label: 'Logs de Auditoria Administrativa',
    category: 'Administração e Segurança',
    description: 'Trilha de auditoria de acessos e eventos críticos'
  },
  {
    key: 'notifications',
    label: 'Notificações do Sistema',
    category: 'Administração e Segurança',
    description: 'Alertas e avisos aos usuários'
  },
  {
    key: 'recycle_bin',
    label: 'Lixeira de Segurança (Recycle Bin)',
    category: 'Administração e Segurança',
    description: 'Registros deletados com retenção de segurança'
  },
  {
    key: 'system_backups',
    label: 'Histórico de Backups',
    category: 'Administração e Segurança',
    description: 'Metadados e manifestos dos snapshots gerados'
  }
];

export interface BackupManifest {
  manifestVersion: 'CAPRI_NEXUS_BACKUP_V3';
  sistema: string;
  timestampIso: string;
  dataStr: string;
  horaStr: string;
  tipo: 'MANUAL' | 'AUTOMATICO';
  statusGeral: 'COMPLETO' | 'PARCIAL' | 'FALHO';
  ambiente: string;
  totalRegistros: number;
  origens: {
    key: string;
    label: string;
    contagem: number;
    status: 'OK' | 'ERRO' | 'IGNORADO';
    erro?: string;
    storageType: 'TURSO_SQL' | 'FIRESTORE' | 'LOCAL_PREFERENCES';
    containsMediaReferences?: boolean;
  }[];
  resumoPorCategoria: Record<string, number>;
  mediaNotice: string;
  localStorageKeysCount: number;
  checksumSha256?: string;
}

export const ALLOWED_FUNCTIONAL_LOCAL_KEYS = [
  'talos_ncac2_records_v2',
  'talos_ncac2_setores_v1',
  'talos_ncac2_sugestoes_v2',
  'talos_ncac2_logs_v2',
  'talos_ncac2_notificacoes_v2',
  'talos_ncac2_max_seq_cursor'
];

/**
 * Valida se uma chave do localStorage é uma chave funcional autorizada,
 * suportando cursores anuais específicos como 'talos_ncac2_max_seq_cursor_2026'
 */
export function isAllowedFunctionalKey(key: string): boolean {
  if (ALLOWED_FUNCTIONAL_LOCAL_KEYS.includes(key)) return true;
  // Padrão restrito para cursores anuais da NCAC 2 (anos entre 2020 e 2050)
  const match = key.match(/^talos_ncac2_max_seq_cursor_(\d{4})$/);
  if (match) {
    const year = parseInt(match[1], 10);
    return year >= 2020 && year <= 2050;
  }
  return false;
}

/**
 * Validação de esquema estrito para dados funcionais locais da NCAC 2
 */
export function validateFunctionalDataEntry(key: string, value: any): { valid: boolean; error?: string } {
  if (!isAllowedFunctionalKey(key)) {
    return { valid: false, error: `Chave funcional '${key}' não é autorizada no catálogo.` };
  }

  // Chaves de lista (registros, setores, sugestões, logs, notificações)
  if (
    key === 'talos_ncac2_records_v2' ||
    key === 'talos_ncac2_setores_v1' ||
    key === 'talos_ncac2_sugestoes_v2' ||
    key === 'talos_ncac2_logs_v2' ||
    key === 'talos_ncac2_notificacoes_v2'
  ) {
    if (!Array.isArray(value)) {
      return { valid: false, error: `A chave funcional '${key}' deve conter uma lista (Array), mas foi fornecida com tipo '${typeof value}'.` };
    }
    // Para sugestões, garantir que cada item seja string ou objeto
    if (key === 'talos_ncac2_sugestoes_v2') {
      const temInvalido = value.some(it => typeof it !== 'string' && (typeof it !== 'object' || it === null));
      if (temInvalido) {
        return { valid: false, error: `Itens na lista de sugestões '${key}' devem ser strings ou objetos válidos.` };
      }
    }
  }

  // Chaves de cursor sequencial (número inteiro >= 0)
  if (key === 'talos_ncac2_max_seq_cursor' || key.startsWith('talos_ncac2_max_seq_cursor_')) {
    const num = typeof value === 'number' ? value : parseInt(String(value), 10);
    if (isNaN(num) || num < 0 || !Number.isInteger(num)) {
      return { valid: false, error: `O cursor sequencial '${key}' deve conter um número inteiro maior ou igual a zero.` };
    }
  }

  return { valid: true };
}

export const ALLOWED_PREFERENCE_PREFIXES = [
  'talos_theme',
  'talos_filtro_',
  'ui_preferences_',
  'capri_nexus_prefs_',
  'talos_sidebar_pinned'
];

export const SUPPORTED_BACKUP_VERSIONS = [
  'CAPRI_NEXUS_BACKUP_V3'
];

/**
 * Sanitiza dados do usuário para expurgar senhas em texto puro e tokens de autenticação
 */
export function sanitizarRegistroParaBackup(collectionKey: string, doc: any): any {
  if (!doc || typeof doc !== 'object') return doc;
  const clone = { ...doc };

  if (collectionKey === 'users') {
    // Nunca exportar senhas reais em texto claro nem tokens
    delete clone.password;
    delete clone.senha;
    delete clone.passwordHash;
    delete clone.sessionToken;
    delete clone.token;
    delete clone.refreshToken;
  }

  return clone;
}

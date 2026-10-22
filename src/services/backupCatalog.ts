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
 * Validação rigorosa de contador sequencial numérico
 * Rejeita estritamente strings alfanuméricas (ex: "12abc"), frações, negativos, tipos incorretos ou valores nulos.
 */
export function validateSequentialCounter(
  key: string, 
  value: any
): { valid: boolean; error?: string; normalizedValue?: number } {
  if (value === null || value === undefined) {
    return { valid: false, error: `O contador sequencial '${key}' não pode ser nulo ou ausente.` };
  }

  if (typeof value === 'object' || typeof value === 'boolean') {
    return { 
      valid: false, 
      error: `O contador sequencial '${key}' deve conter um número inteiro não negativo, mas foi fornecido com tipo '${Array.isArray(value) ? 'Array' : typeof value}'.` 
    };
  }

  let parsedNumber: number;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return { valid: false, error: `O contador sequencial '${key}' não pode ser uma string vazia.` };
    }
    // Rejeitar terminantemente se contiver letras (como "12abc"), símbolos ou notações não puramente inteiras
    if (!/^\d+$/.test(trimmed)) {
      return { 
        valid: false, 
        error: `O contador sequencial '${key}' contém caracteres inválidos com letras: "${value}". Valores sequenciais devem ser estritamente numéricos inteiros.` 
      };
    }
    parsedNumber = Number(trimmed);
  } else if (typeof value === 'number') {
    if (!Number.isFinite(value) || isNaN(value) || !Number.isInteger(value) || value < 0) {
      return { 
        valid: false, 
        error: `O contador sequencial '${key}' deve conter um número inteiro não negativo válido (recebido: ${value}).` 
      };
    }
    parsedNumber = value;
  } else {
    return { valid: false, error: `O contador sequencial '${key}' possui tipo incompatível.` };
  }

  if (!Number.isSafeInteger(parsedNumber) || parsedNumber < 0) {
    return { valid: false, error: `O contador sequencial '${key}' excede os limites de inteiros seguros ou é negativo.` };
  }

  return { valid: true, normalizedValue: parsedNumber };
}

/**
 * Validação rigorosa de lista de ocorrências (SGQ / NCAC 2)
 * Rejeita estritamente listas que contenham tipos primitivos ou nulos, como [123, null].
 */
export function validateOcorrenciasList(
  key: string, 
  list: any
): { valid: boolean; error?: string } {
  if (!Array.isArray(list)) {
    return { 
      valid: false, 
      error: `A lista de ocorrências '${key}' deve ser uma lista (Array), mas foi fornecida com tipo '${typeof list}'.` 
    };
  }

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { 
        valid: false, 
        error: `A lista de ocorrências '${key}' contém item inválido na posição #${i + 1} (esperado objeto de ocorrência com campos válidos, recebido '${item === null ? 'null' : (Array.isArray(item) ? 'Array' : typeof item)}' com valor ${JSON.stringify(item)}). Listas com itens primitivos ou nulos como [123, null] são proibidas.` 
      };
    }

    if (!item.id || typeof item.id !== 'string' || !item.id.trim()) {
      return { 
        valid: false, 
        error: `A lista de ocorrências '${key}', item #${i + 1}: campo 'id' obrigatório ausente ou inválido.` 
      };
    }

    if (item.numRegistro !== undefined && typeof item.numRegistro !== 'string' && typeof item.numRegistro !== 'number') {
      return { 
        valid: false, 
        error: `A lista de ocorrências '${key}', item #${i + 1} (${item.id}): campo 'numRegistro' possui formato inválido.` 
      };
    }

    if (item.origem !== undefined && typeof item.origem !== 'string') {
      return { 
        valid: false, 
        error: `A lista de ocorrências '${key}', item #${i + 1} (${item.id}): campo 'origem' deve ser texto (string).` 
      };
    }

    if (item.status !== undefined && typeof item.status !== 'string') {
      return { 
        valid: false, 
        error: `A lista de ocorrências '${key}', item #${i + 1} (${item.id}): campo 'status' deve ser texto (string).` 
      };
    }

    // Se houver sublistas como plano de ação ou ações, garantir que não contenham primitivos/nulos
    if (item.planoAcao !== undefined && item.planoAcao !== null) {
      if (!Array.isArray(item.planoAcao)) {
        return { valid: false, error: `A lista de ocorrências '${key}', item #${i + 1} (${item.id}): campo 'planoAcao' deve ser uma lista (Array).` };
      }
      for (let pIdx = 0; pIdx < item.planoAcao.length; pIdx++) {
        const p = item.planoAcao[pIdx];
        if (!p || typeof p !== 'object' || Array.isArray(p)) {
          return { valid: false, error: `A lista de ocorrências '${key}', item #${i + 1} (${item.id}): 'planoAcao' contém item inválido na posição #${pIdx + 1}.` };
        }
      }
    }
  }

  return { valid: true };
}

/**
 * Validação de registros individuais de coleções canônicas de acordo com contratos reais
 */
export function validateCollectionRecord(
  collKey: string, 
  item: any, 
  index: number
): { valid: boolean; error?: string } {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return { 
      valid: false, 
      error: `Coleção "${collKey}", registro #${index + 1}: formato inválido (esperado objeto, recebido '${item === null ? 'null' : (Array.isArray(item) ? 'Array' : typeof item)}').` 
    };
  }

  // ID do registro obrigatório e não vazio (rejeitando identificadores vazios ou contendo apenas espaços)
  const itemId = item.id !== undefined && item.id !== null ? String(item.id).trim() : '';
  if (!itemId) {
    return { valid: false, error: `Coleção "${collKey}", registro #${index + 1}: identificador único ("id") ausente, vazio ou contendo somente espaços.` };
  }

  // 1. Ordens de Serviço (ordens_servico e tickets)
  if (collKey === 'ordens_servico' || collKey === 'tickets') {
    // 1.1 numeroOs: campo numérico inteiro positivo obrigatório (rejeita estritamente objetos, listas, strings com letras, etc.)
    if (item.numeroOs === undefined || item.numeroOs === null) {
      return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" é obrigatório.` };
    }

    if (typeof item.numeroOs === 'object' || Array.isArray(item.numeroOs) || typeof item.numeroOs === 'boolean') {
      return { 
        valid: false, 
        error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" deve ser um número inteiro, mas foi fornecido com tipo '${Array.isArray(item.numeroOs) ? 'Array' : typeof item.numeroOs}'. Objetos e listas são terminantemente rejeitados.` 
      };
    }

    if (typeof item.numeroOs === 'string') {
      const cleanStr = item.numeroOs.trim();
      if (!cleanStr || !/^\d+$/.test(cleanStr)) {
        return { 
          valid: false, 
          error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" ("${item.numeroOs}") contém caracteres não numéricos ou formato inválido.` 
        };
      }
      if (Number(cleanStr) <= 0) {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" deve ser maior que zero.` };
      }
    } else if (typeof item.numeroOs === 'number') {
      if (isNaN(item.numeroOs) || !Number.isInteger(item.numeroOs) || item.numeroOs <= 0) {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" deve ser um número inteiro positivo válido.` };
      }
    } else {
      return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numeroOs" inválido.` };
    }

    // 1.2 Custos financeiros (custo, custoPecas, custoMaoDeObra, custoTerceiros, custoOutros)
    const camposCusto = ['custo', 'custoPecas', 'custoMaoDeObra', 'custoTerceiros', 'custoOutros'];
    for (const cKey of camposCusto) {
      const val = item[cKey];
      if (val !== undefined && val !== null) {
        if (typeof val === 'object' || typeof val === 'boolean') {
          return { 
            valid: false, 
            error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "${cKey}" possui formato inválido (recebido tipo '${typeof val}').` 
          };
        }
        if (typeof val === 'string') {
          const s = val.trim().replace(',', '.');
          // Rejeitar se contiver letras ou caracteres inválidos (ex: "12abc", "cem reais")
          if (!/^-?\d+(\.\d+)?$/.test(s)) {
            return { 
              valid: false, 
              error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "${cKey}" possui formato incorreto com letras ("${val}"). Deve ser valor numérico.` 
            };
          }
          const num = Number(s);
          if (isNaN(num) || num < 0) {
            return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "${cKey}" deve ser maior ou igual a zero.` };
          }
        } else if (typeof val === 'number') {
          if (isNaN(val) || !Number.isFinite(val) || val < 0) {
            return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "${cKey}" deve ser um número finito maior ou igual a zero.` };
          }
        }
      }
    }

    // 1.3 Campos de texto fundamentais da OS
    const camposTexto = ['status', 'tipoManutencao', 'dataAbertura', 'departamento', 'solicitante', 'equipamento', 'descricaoOcorrencia', 'descricao'];
    for (const tKey of camposTexto) {
      const tVal = item[tKey];
      if (tVal !== undefined && tVal !== null) {
        if (typeof tVal !== 'string') {
          return { 
            valid: false, 
            error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "${tKey}" deve ser texto (string), recebido tipo '${typeof tVal}'.` 
          };
        }
      }
    }

    // 1.4 Tempo de parada
    if (item.tempoParadaHoras !== undefined && item.tempoParadaHoras !== null) {
      if (typeof item.tempoParadaHoras === 'object' || typeof item.tempoParadaHoras === 'boolean') {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "tempoParadaHoras" deve ser numérico.` };
      }
      const num = Number(item.tempoParadaHoras);
      if (isNaN(num) || num < 0 || !Number.isFinite(num)) {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "tempoParadaHoras" deve ser número finito maior ou igual a zero.` };
      }
    }

    // 1.5 pecasUtilizadas deve ser lista de objetos válidos (não pode conter [123, null])
    if (item.pecasUtilizadas !== undefined && item.pecasUtilizadas !== null) {
      if (!Array.isArray(item.pecasUtilizadas)) {
        return { 
          valid: false, 
          error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "pecasUtilizadas" deve ser uma lista (Array), mas foi fornecido com tipo '${typeof item.pecasUtilizadas}'.` 
        };
      }
      for (let pIdx = 0; pIdx < item.pecasUtilizadas.length; pIdx++) {
        const p = item.pecasUtilizadas[pIdx];
        if (!p || typeof p !== 'object' || Array.isArray(p)) {
          return { 
            valid: false, 
            error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): lista "pecasUtilizadas" contém item inválido na posição #${pIdx + 1} (esperado objeto de peça, recebido '${p === null ? 'null' : typeof p}'). Itens como [123, null] são proibidos.` 
          };
        }
      }
    }

    // 1.6 checklistExecucao deve ser lista de objetos válidos
    if (item.checklistExecucao !== undefined && item.checklistExecucao !== null) {
      if (!Array.isArray(item.checklistExecucao)) {
        return { 
          valid: false, 
          error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "checklistExecucao" deve ser uma lista (Array).` 
        };
      }
      for (let cIdx = 0; cIdx < item.checklistExecucao.length; cIdx++) {
        const c = item.checklistExecucao[cIdx];
        if (!c || typeof c !== 'object' || Array.isArray(c)) {
          return { 
            valid: false, 
            error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): lista "checklistExecucao" contém item inválido na posição #${cIdx + 1}.` 
          };
        }
      }
    }

    // 1.7 Fotos e anexos devem ser listas de strings
    if (item.fotos !== undefined && item.fotos !== null) {
      if (!Array.isArray(item.fotos) || item.fotos.some((f: any) => typeof f !== 'string')) {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "fotos" deve ser lista de textos (URLs/caminhos).` };
      }
    }
  }

  // 2. Configurações e Sequenciadores (_configuracoes)
  if (collKey === '_configuracoes') {
    const camposSeq = ['proximoNumero', 'cursor', 'ultimoNumero', 'sequencia', 'valor'];
    for (const sKey of camposSeq) {
      if (item[sKey] !== undefined && item[sKey] !== null) {
        // Se for string com letras (ex: "12abc") ou formato inválido
        if (typeof item[sKey] === 'string' && !/^\d+$/.test(item[sKey].trim())) {
          return { 
            valid: false, 
            error: `Coleção "_configuracoes", documento "${itemId}": campo sequencial "${sKey}" contém caracteres inválidos com letras: "${item[sKey]}".` 
          };
        }
      }
    }
  }

  // 3. Ocorrências SGQ (nc_ac2_records e nc_ac_records)
  if (collKey === 'nc_ac2_records' || collKey === 'nc_ac_records') {
    if (item.numRegistro !== undefined && typeof item.numRegistro !== 'string' && typeof item.numRegistro !== 'number') {
      return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "numRegistro" possui formato inválido.` };
    }
    if (item.status !== undefined && typeof item.status !== 'string') {
      return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "status" deve ser texto.` };
    }
    if (item.planoAcao !== undefined && item.planoAcao !== null) {
      if (!Array.isArray(item.planoAcao)) {
        return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): campo "planoAcao" deve ser lista.` };
      }
      for (let pIdx = 0; pIdx < item.planoAcao.length; pIdx++) {
        const p = item.planoAcao[pIdx];
        if (!p || typeof p !== 'object' || Array.isArray(p)) {
          return { valid: false, error: `Coleção "${collKey}", registro #${index + 1} (${itemId}): item #${pIdx + 1} de "planoAcao" é inválido.` };
        }
      }
    }
  }

  // 4. Usuários (users)
  if (collKey === 'users') {
    if (!item.email && !item.username) {
      return { valid: false, error: `Coleção "users", registro #${index + 1} (${itemId}): usuário sem email e sem username cadastrados.` };
    }
  }

  // 5. Boletim de Produção (boletim_producao)
  if (collKey === 'boletim_producao') {
    if (!item.data || !item.turno) {
      return { valid: false, error: `Coleção "boletim_producao", registro #${index + 1} (${itemId}): campos "data" e "turno" são obrigatórios.` };
    }
  }

  return { valid: true };
}

/**
 * Validação de esquema estrito para dados funcionais locais da NCAC 2 e cursores
 */
export function validateFunctionalDataEntry(
  key: string, 
  value: any
): { valid: boolean; error?: string; normalizedValue?: any } {
  if (!isAllowedFunctionalKey(key)) {
    return { valid: false, error: `Chave funcional '${key}' não é autorizada no catálogo.` };
  }

  // 1. Ocorrências NCAC 2 (talos_ncac2_records_v2)
  if (key === 'talos_ncac2_records_v2') {
    const listCheck = validateOcorrenciasList(key, value);
    if (!listCheck.valid) {
      return listCheck;
    }
    return { valid: true, normalizedValue: value };
  }

  // 2. Setores NCAC 2 (talos_ncac2_setores_v1)
  if (key === 'talos_ncac2_setores_v1') {
    if (!Array.isArray(value)) {
      return { valid: false, error: `A chave funcional '${key}' deve conter uma lista (Array), mas foi fornecida com tipo '${typeof value}'.` };
    }
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (typeof item !== 'string' && (typeof item !== 'object' || item === null)) {
        return { valid: false, error: `Lista '${key}', item #${i + 1}: setor inválido (esperado string ou objeto de setor).` };
      }
    }
    return { valid: true, normalizedValue: value };
  }

  // 3. Sugestões NCAC 2 (talos_ncac2_sugestoes_v2)
  if (key === 'talos_ncac2_sugestoes_v2') {
    if (!Array.isArray(value)) {
      return { valid: false, error: `A chave funcional '${key}' deve conter uma lista (Array), mas foi fornecida com tipo '${typeof value}'.` };
    }
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (typeof item !== 'string' && (typeof item !== 'object' || item === null)) {
        return { valid: false, error: `Lista '${key}', item #${i + 1}: sugestão inválida (esperado string ou objeto de sugestão).` };
      }
    }
    return { valid: true, normalizedValue: value };
  }

  // 4. Logs NCAC 2 (talos_ncac2_logs_v2)
  if (key === 'talos_ncac2_logs_v2') {
    if (!Array.isArray(value)) {
      return { valid: false, error: `A chave funcional '${key}' deve conter uma lista (Array), mas foi fornecida com tipo '${typeof value}'.` };
    }
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (!item || typeof item !== 'object') {
        return { valid: false, error: `Lista '${key}', item #${i + 1}: log inválido (esperado objeto).` };
      }
    }
    return { valid: true, normalizedValue: value };
  }

  // 5. Notificações NCAC 2 (talos_ncac2_notificacoes_v2)
  if (key === 'talos_ncac2_notificacoes_v2') {
    if (!Array.isArray(value)) {
      return { valid: false, error: `A chave funcional '${key}' deve conter uma lista (Array), mas foi fornecida com tipo '${typeof value}'.` };
    }
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (!item || typeof item !== 'object') {
        return { valid: false, error: `Lista '${key}', item #${i + 1}: notificação inválida (esperado objeto).` };
      }
    }
    return { valid: true, normalizedValue: value };
  }

  // 6. Chaves de cursor sequencial (número inteiro não-negativo representável com segurança)
  if (key === 'talos_ncac2_max_seq_cursor' || key.startsWith('talos_ncac2_max_seq_cursor_') || key.includes('cursor')) {
    return validateSequentialCounter(key, value);
  }

  return { valid: true, normalizedValue: value };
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


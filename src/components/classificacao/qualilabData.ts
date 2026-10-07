import { 
  QualilabApontamento, 
  QualilabCategoria, 
  QualilabPrioridade, 
  QualilabStatus,
  QualilabResponsavelStat,
  QualilabAtividadeStat,
  QualilabDiaEvolucao,
  QUALILAB_CATEGORIAS_FIXAS
} from './qualilabTypes';
import { somarDias, formatarDataBr } from './calculations';

export const QUALILAB_STORAGE_KEY = 'talos_qualilab_apontamentos_v1';
export const QUALILAB_SUBTIPOS_KEY = 'talos_qualilab_subtipos_v1';
export const QUALILAB_RESPONSAVEIS_KEY = 'talos_qualilab_responsaveis_v1';

export const SUBTIPOS_PADRAO_INICIAIS: string[] = [
  'Prévia de Tulha',
  'Compra Física',
  'Amostra de Embarque',
  'Rebenefício / Repasse',
  'Amostra de Pátio',
  'Padrão Especial (Micro-lote)',
  'Emitir Guia',
  'Catação e Peneira',
  'Prova Sensorial de Fechamento',
  'Envio para Exportador'
];

export const RESPONSAVEIS_PADRAO_INICIAIS: string[] = [
  'Marcos Lima',
  'Jaciel Magalhães',
  'Ana Flávia',
  'Gabriel Borges'
];

export const SETORES_PADRAO_INICIAIS: string[] = [
  'Laboratório de Classificação',
  'Mesa de Prova (Cupping)',
  'Torrefação de Amostras',
  'Pátio e Armazém',
  'Controle de Qualidade',
  'Expedição de Amostras'
];

/**
 * Calcula a data de prazo com base na prioridade da tarefa
 */
export function calcularPrazoPorPrioridade(dataEntrada: string, prioridade: QualilabPrioridade): string {
  switch (prioridade) {
    case 'Crítica':
      return dataEntrada; // Mesmo dia
    case 'Alta':
      return somarDias(dataEntrada, 1);
    case 'Média':
      return somarDias(dataEntrada, 2);
    case 'Baixa':
      return somarDias(dataEntrada, 3);
    default:
      return somarDias(dataEntrada, 2);
  }
}

/**
 * Calcula a diferença em dias entre duas datas (YYYY-MM-DD)
 */
export function calcularDiferencaDias(dataInicio: string, dataFim: string): number {
  try {
    const d1 = new Date(`${dataInicio}T12:00:00`);
    const d2 = new Date(`${dataFim}T12:00:00`);
    const diffTime = d2.getTime() - d1.getTime();
    return Math.max(0, Math.round(diffTime / (1000 * 60 * 60 * 24)));
  } catch {
    return 0;
  }
}

/**
 * Mock inicial espelhado exatamente nas métricas da planilha enviada pelo usuário
 */
export const INITIAL_QUALILAB_MOCK: QualilabApontamento[] = [
  // Marcos Lima
  {
    id: 'apt-001',
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Classificação Física',
    subtipo: 'Compra Física',
    loteRef: 'LOT-2026-881',
    fornecedorCliente: 'Fazenda Bela Vista',
    prioridade: 'Alta',
    responsavel: 'Marcos Lima',
    prazo: '2026-09-09',
    status: 'Em Andamento',
    naoConforme: true,
    observacao: 'Peneira 16+ abaixo do padrão'
  },
  {
    id: 'apt-002',
    dataEntrada: '2026-09-08',
    setor: 'Torrefação de Amostras',
    categoria: 'Torra',
    subtipo: 'Prévia de Tulha',
    loteRef: 'LOT-2026-882',
    fornecedorCliente: 'Cooperativa Regional',
    prioridade: 'Média',
    responsavel: 'Marcos Lima',
    prazo: '2026-09-10',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0,
    observacao: 'Ponto de torra médio Agtron 55'
  },
  {
    id: 'apt-003',
    dataEntrada: '2026-09-08',
    setor: 'Mesa de Prova (Cupping)',
    categoria: 'Cupping',
    subtipo: 'Padrão Especial (Micro-lote)',
    loteRef: 'LOT-2026-883',
    fornecedorCliente: 'Sitio Cachoeira',
    prioridade: 'Alta',
    responsavel: 'Marcos Lima',
    prazo: '2026-09-09',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0,
    observacao: 'Bebida estritamente mole pontuação 85 SCA'
  },
  {
    id: 'apt-004',
    dataEntrada: '2026-09-08',
    setor: 'Expedição de Amostras',
    categoria: 'Envio de Amostra',
    subtipo: 'Envio para Exportador',
    loteRef: 'LOT-2026-884',
    fornecedorCliente: 'Exportadora Sul Minas',
    prioridade: 'Baixa',
    responsavel: 'Marcos Lima',
    prazo: '2026-09-11',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0,
    observacao: 'Amostra postada via transportadora'
  },

  // Jaciel Magalhães
  {
    id: 'apt-005',
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Classificação Física',
    subtipo: 'Prévia de Tulha',
    loteRef: 'LOT-2026-890',
    fornecedorCliente: 'Agropecuária Cerrado',
    prioridade: 'Alta',
    responsavel: 'Jaciel Magalhães',
    prazo: '2026-09-09',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0,
    observacao: 'Defeitos COB tipo 4'
  },
  {
    id: 'apt-006',
    dataEntrada: '2026-09-08',
    setor: 'Torrefação de Amostras',
    categoria: 'Torra',
    subtipo: 'Amostra de Embarque',
    loteRef: 'LOT-2026-891',
    fornecedorCliente: 'Fazenda Primavera',
    prioridade: 'Média',
    responsavel: 'Jaciel Magalhães',
    prazo: '2026-09-10',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  {
    id: 'apt-007',
    dataEntrada: '2026-09-08',
    setor: 'Mesa de Prova (Cupping)',
    categoria: 'Cupping',
    subtipo: 'Compra Física',
    loteRef: 'LOT-2026-892',
    fornecedorCliente: 'Produtor Walter Jr',
    prioridade: 'Alta',
    responsavel: 'Jaciel Magalhães',
    prazo: '2026-09-09',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  {
    id: 'apt-008',
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Atividade Geral',
    subtipo: 'Catação e Peneira',
    loteRef: 'LOT-2026-893',
    fornecedorCliente: 'Cafés do Brasil Ltda',
    prioridade: 'Média',
    responsavel: 'Jaciel Magalhães',
    prazo: '2026-09-10',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  {
    id: 'apt-009',
    dataEntrada: '2026-09-04',
    setor: 'Laboratório de Classificação',
    categoria: 'Classificação Física',
    subtipo: 'Compra Física',
    loteRef: 'LOT-2026-850',
    fornecedorCliente: 'Fazenda Três Corações',
    prioridade: 'Alta',
    responsavel: 'Jaciel Magalhães',
    prazo: '2026-09-05',
    status: 'Em Andamento',
    naoConforme: true,
    observacao: 'Aguardando reamostragem'
  },

  // Ana Flávia
  {
    id: 'apt-010',
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Atividade Geral',
    subtipo: 'Catação e Peneira',
    loteRef: 'LOT-2026-901',
    fornecedorCliente: 'Fazenda São José',
    prioridade: 'Alta',
    responsavel: 'Ana Flávia',
    prazo: '2026-09-09',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  {
    id: 'apt-011',
    dataEntrada: '2026-09-08',
    setor: 'Expedição de Amostras',
    categoria: 'Envio de Amostra',
    subtipo: 'Envio para Exportador',
    loteRef: 'LOT-2026-902',
    fornecedorCliente: 'Companhia de Café Santos',
    prioridade: 'Média',
    responsavel: 'Ana Flávia',
    prazo: '2026-09-10',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  {
    id: 'apt-012',
    dataEntrada: '2026-09-08',
    setor: 'Expedição de Amostras',
    categoria: 'Envio de Amostra',
    subtipo: 'Amostra de Embarque',
    loteRef: 'LOT-2026-903',
    fornecedorCliente: 'Exportadora Global Coffee',
    prioridade: 'Alta',
    responsavel: 'Ana Flávia',
    prazo: '2026-09-09',
    status: 'Concluído',
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  },
  // Mais 9 concluídas hoje para fechar 11 de Ana Flávia e total de 18 no dia
  ...Array.from({ length: 9 }).map((_, idx) => ({
    id: `apt-af-auto-${idx}`,
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Atividade Geral' as QualilabCategoria,
    subtipo: 'Catação e Peneira',
    loteRef: `LOT-2026-AF${idx + 10}`,
    fornecedorCliente: 'Produtores Cooperados',
    prioridade: 'Média' as QualilabPrioridade,
    responsavel: 'Ana Flávia',
    prazo: '2026-09-10',
    status: 'Concluído' as QualilabStatus,
    dataConclusao: '2026-09-08',
    tempoConclusaoDias: 0
  })),

  // Backlog de tarefas em aberto e atrasadas conforme planilha (Marcos Lima com 33 atrasadas antigas)
  ...Array.from({ length: 33 }).map((_, idx) => ({
    id: `apt-atrasada-${idx}`,
    dataEntrada: '2026-09-03',
    setor: 'Laboratório de Classificação',
    categoria: (idx % 2 === 0 ? 'Classificação Física' : 'Torra') as QualilabCategoria,
    subtipo: 'Compra Física',
    loteRef: `LOT-ATRASADO-${idx + 1}`,
    fornecedorCliente: `Produtor Regional ${idx + 1}`,
    prioridade: 'Alta' as QualilabPrioridade,
    responsavel: 'Marcos Lima',
    prazo: '2026-09-05',
    status: 'Não Iniciado' as QualilabStatus
  })),

  // Tarefas recentes abertas da Ana Flávia (18 em aberto)
  ...Array.from({ length: 18 }).map((_, idx) => ({
    id: `apt-af-aberta-${idx}`,
    dataEntrada: '2026-09-08',
    setor: 'Laboratório de Classificação',
    categoria: 'Classificação Física' as QualilabCategoria,
    subtipo: 'Prévia de Tulha',
    loteRef: `LOT-2026-AB${idx + 1}`,
    fornecedorCliente: `Lote Cooperativa ${idx + 1}`,
    prioridade: (idx < 5 ? 'Crítica' : 'Alta') as QualilabPrioridade,
    responsavel: 'Ana Flávia',
    prazo: '2026-09-09',
    status: 'Em Andamento' as QualilabStatus
  }))
];

export const loadStoredQualilabApontamentos = (): QualilabApontamento[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_QUALILAB_MOCK;
};

export const saveStoredQualilabApontamentos = (data: QualilabApontamento[]) => {
  try {
    localStorage.setItem(QUALILAB_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const loadStoredQualilabSubtipos = (): string[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_SUBTIPOS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return SUBTIPOS_PADRAO_INICIAIS;
};

export const saveStoredQualilabSubtipos = (data: string[]) => {
  try {
    localStorage.setItem(QUALILAB_SUBTIPOS_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const loadStoredQualilabResponsaveis = (): string[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_RESPONSAVEIS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return RESPONSAVEIS_PADRAO_INICIAIS;
};

export const saveStoredQualilabResponsaveis = (data: string[]) => {
  try {
    localStorage.setItem(QUALILAB_RESPONSAVEIS_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const QUALILAB_SUGESTOES_KEY = 'talos_qualilab_sugestoes_v1';
export const QUALILAB_LOGS_KEY = 'talos_qualilab_logs_v1';
export const QUALILAB_NOTIFICACOES_KEY = 'talos_qualilab_notificacoes_v1';

export const INITIAL_QUALILAB_SUGESTOES: any[] = [
  {
    id: 'sug-ql-001',
    sugestao: 'Inserir indicador automático de umidade da amostra ao apontar prova sensorial de fechamento.',
    ondeSeAplica: 'Laudos e Resultados Técnicos',
    status: 'APLICADO',
    criadoPor: 'Jaciel Magalhães',
    data: '02/10/2026',
    hora: '10:15',
    dataHoraIso: '2026-10-02T13:15:00.000Z'
  },
  {
    id: 'sug-ql-002',
    sugestao: 'Padronizar etiqueta de lote especial com código de barras para agilizar bipagem na mesa de cupping.',
    ondeSeAplica: 'Torra e Cupping',
    status: 'PENDENTE',
    criadoPor: 'Ana Flávia',
    data: '05/10/2026',
    hora: '14:40',
    dataHoraIso: '2026-10-05T17:40:00.000Z'
  }
];

export const loadStoredQualilabSugestoes = (): any[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_SUGESTOES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_QUALILAB_SUGESTOES;
};

export const saveStoredQualilabSugestoes = (data: any[]) => {
  try {
    localStorage.setItem(QUALILAB_SUGESTOES_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const INITIAL_QUALILAB_LOGS: any[] = [
  {
    id: 'log-ql-001',
    dataHora: '2026-10-05T17:40:00.000Z',
    usuario: 'Ana Flávia',
    acao: 'SUGESTAO',
    titulo: 'Nova Sugestão de Melhoria Criada',
    detalhes: 'Padronizar etiqueta de lote especial com código de barras'
  },
  {
    id: 'log-ql-002',
    dataHora: '2026-10-06T09:12:00.000Z',
    usuario: 'Marcos Lima',
    acao: 'CRIACAO',
    titulo: 'Lote de Classificação Física Cadastrado',
    detalhes: 'Lote LOT-2026-CF99 • Fornecedor: Cooperativa Regional'
  }
];

export const loadStoredQualilabLogs = (): any[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_QUALILAB_LOGS;
};

export const saveStoredQualilabLogs = (data: any[]) => {
  try {
    localStorage.setItem(QUALILAB_LOGS_KEY, JSON.stringify(data));
  } catch (_) {}
};

export const loadStoredQualilabNotificacoes = (): any[] => {
  try {
    const raw = localStorage.getItem(QUALILAB_NOTIFICACOES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
};

export const saveStoredQualilabNotificacoes = (data: any[]) => {
  try {
    localStorage.setItem(QUALILAB_NOTIFICACOES_KEY, JSON.stringify(data));
  } catch (_) {}
};


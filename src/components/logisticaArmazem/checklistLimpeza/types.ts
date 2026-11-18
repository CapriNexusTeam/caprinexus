export type ChecklistLimpezaStatus =
  | 'EM_ANDAMENTO'
  | 'AGUARDANDO_APROVACAO'
  | 'LINHA_APTA_RECEBIMENTO'
  | 'APROVADO'
  | 'REPROVADO';

export type EtapaStatus = 'CONCLUIDA' | 'EM_ANDAMENTO' | 'BLOQUEADA' | 'REPROVADA';

export type EtapaLimpezaTipo = 'check' | 'foto' | 'check_aprovacao';

export interface EtapaLimpezaDef {
  numero: number;
  titulo: string;
  descricao: string;
  tipo: EtapaLimpezaTipo;
  fotoObrigatoria: boolean;
  orientacaoFoto?: string;
  destaque?: boolean;
}

export interface FotoAnexo {
  id: string;
  url: string; // Base64 data URL ou URL da imagem no servidor
  nomeArquivo: string;
  enviadoEm: string; // ISO string
  tamanhoBytes?: number;
  checklistId?: string; // ID único do checklist de origem
  etapaNumero?: number; // Número da etapa correspondente (1 a 8)
  etapaId?: string; // Identificador único composto: `${checklistId}_etapa_${etapaNumero}`
  storagePath?: string; // Caminho isolado no Storage do servidor (quando aplicável)
  salvaNoServidor?: boolean; // Indica confirmação persistida no banco/servidor
}

export interface HistoricoEventoLimpeza {
  id: string;
  dataHora: string; // ISO string
  usuario: string;
  acao: string;
  detalhes?: string;
  statusAnterior?: ChecklistLimpezaStatus;
  statusNovo?: ChecklistLimpezaStatus;
  etapaNumero?: number;
}

export interface ItemLimpezaCompletaEtapa8 {
  id: string; // 'moega' | 'interna_moega' | 'pe_elevador' | 'caixa_batedores' | 'imas_balanca'
  numeroItem: number;
  titulo: string;
  orientacaoFoto: string;
  foto?: FotoAnexo;
  concluido: boolean;
  dataHora?: string;
}

export const ITENS_LIMPEZA_COMPLETA_ETAPA8: Array<{
  id: string;
  numeroItem: number;
  titulo: string;
  orientacaoFoto: string;
}> = [
    {
      id: 'moega',
      numeroItem: 1,
      titulo: 'Limpeza da moega — etapa com envio de foto',
      orientacaoFoto: 'Foto comprovando a limpeza da área da moega'
    },
    {
      id: 'interna_moega',
      numeroItem: 2,
      titulo: 'Limpeza interna da moega — envio de foto',
      orientacaoFoto: 'Foto comprovando o interior da moega limpo'
    },
    {
      id: 'pe_elevador',
      numeroItem: 3,
      titulo: 'Limpeza do pé do elevador — envio de foto',
      orientacaoFoto: 'Foto comprovando a limpeza do pé do elevador de canecas'
    },
    {
      id: 'caixa_batedores',
      numeroItem: 4,
      titulo: 'Limpeza da caixa com batedores — envio de foto do resíduo removido',
      orientacaoFoto: 'Foto nítida do resíduo removido durante a limpeza da caixa com batedores'
    },
    {
      id: 'imas_balanca',
      numeroItem: 5,
      titulo: 'Limpeza dos ímãs da balança/embegadeira — envio de foto',
      orientacaoFoto: 'Foto comprovando a limpeza e desimpregnação dos ímãs'
    }
  ];

export interface RegistroEtapaLimpeza {
  numero: number;
  checklistId?: string;
  etapaId?: string; // Identificador único composto: `${checklistId}_etapa_${numero}`
  concluida: boolean;
  statusEtapa: EtapaStatus;
  lote?: string;
  responsavel?: string;
  responsavelId?: string;
  responsavelUsername?: string;
  dataHoraInicio?: string; // ISO string real do início da etapa
  dataHoraConclusao?: string; // ISO string real da conclusão da etapa
  tempoGastoMs?: number; // Duração real em milissegundos entre início e conclusão
  foto?: FotoAnexo;
  fotos?: FotoAnexo[];
  observacoes?: string;
  motivoReprovacao?: string;
  // Campos legados mantidos exclusivamente para compatibilidade de históricos antigos
  respostaDiaAnterior?: 'SIM' | 'NAO';
  validadaAutomaticamente?: boolean;
  checklistOrigemId?: string;
  loteOrigem?: string;
  dataOrigem?: string;
  tipoLimpeza?: 'SUPERFICIAL' | 'COMPLETA';
  itensLimpezaCompleta?: Record<string, ItemLimpezaCompletaEtapa8>;
}

/**
 * Valida se um objeto FotoAnexo possui URL de imagem válida e pertence ao checklist/etapa esperados.
 */
export function isFotoAnexoValida(
  foto?: FotoAnexo | null,
  checklistId?: string,
  etapaNumero?: number
): foto is FotoAnexo {
  if (!foto || typeof foto.url !== 'string') return false;
  const urlTrim = foto.url.trim();
  if (urlTrim.length < 10) return false;
  const formatoValido =
    urlTrim.startsWith('data:image/') ||
    urlTrim.startsWith('https://') ||
    urlTrim.startsWith('http://');
  if (!formatoValido) return false;

  if (checklistId && foto.checklistId && foto.checklistId !== checklistId) {
    return false;
  }
  if (etapaNumero !== undefined && foto.etapaNumero !== undefined && foto.etapaNumero !== etapaNumero) {
    return false;
  }
  return true;
}

/**
 * Retorna com segurança todas as fotos válidas anexadas a uma etapa,
 * filtrando por ID do checklist e número da etapa para impedir vazamento entre checklists.
 */
export function getFotosEtapa(
  reg?: RegistroEtapaLimpeza | null,
  checklistId?: string,
  etapaNumero?: number
): FotoAnexo[] {
  if (!reg) return [];
  const checklistAlvo = checklistId || reg.checklistId;
  const etapaAlvo = etapaNumero !== undefined ? etapaNumero : reg.numero;

  if (checklistId && reg.checklistId && reg.checklistId !== checklistId) {
    return [];
  }

  const brutas: FotoAnexo[] = [];
  if (Array.isArray(reg.fotos) && reg.fotos.length > 0) {
    brutas.push(...reg.fotos);
  } else if (reg.foto && reg.foto.url) {
    brutas.push(reg.foto);
  }

  const vistas = new Set<string>();
  const validas: FotoAnexo[] = [];
  for (const f of brutas) {
    if (!isFotoAnexoValida(f, checklistAlvo, etapaAlvo)) continue;
    const chave = f.id || f.url;
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    validas.push(f);
  }
  return validas;
}

/**
 * Obtém com segurança o registro de uma etapa a partir do dicionário ou array de etapas,
 * prevenindo inconsistências entre chaves numéricas e strings (ex: 4 vs '4' ou array index).
 */
export function getRegistroEtapa(
  etapas: Record<number, RegistroEtapaLimpeza> | RegistroEtapaLimpeza[] | undefined | null,
  numero: number
): RegistroEtapaLimpeza | undefined {
  if (!etapas) return undefined;
  if (Array.isArray(etapas)) {
    return etapas.find((e: any) => e && e.numero === numero) || (etapas as any)[numero] || (etapas as any)[numero - 1];
  }
  return (etapas as any)[numero] || (etapas as any)[String(numero)];
}

export interface AprovacaoFinalFilipe {
  conferidoPorFilipe: boolean;
  nomeAprovador: string; // "Filipe" ou nome do aprovador
  aprovadorId?: string;
  aprovadorUsername?: string;
  dataHora: string; // ISO string
  parecer?: string;
  decisao: 'APROVADO' | 'SOLICITADA_CORRECAO';
  etapaReprovadaNumero?: number;
}

export interface AprovacaoLiberacaoRecebimento {
  aprovada: boolean;
  aprovadoPor: string;
  aprovadorId?: string;
  aprovadorUsername?: string;
  dataHora: string; // ISO string
  parecer?: string;
}

export interface ChecklistLimpezaLinha {
  id: string;
  dataExecucao: string; // YYYY-MM-DD
  linha: string; // ex: "Linha 01 — Rebenefício Geral", "Linha 02", etc.
  lote: string; // Identificador / número do lote obrigatório
  responsavelLimpeza: string;
  responsavelId?: string;
  responsavelUsername?: string;
  criadoPor?: string;
  criadoPorId?: string;
  criadoPorUsername?: string;
  horarioInicio: string; // HH:mm
  horarioConclusao?: string; // HH:mm
  dataHoraInicio?: string; // ISO string real do início do checklist
  dataHoraConclusao?: string; // ISO string real da conclusão (Etapa 8)
  tempoTotalMs?: number; // Tempo total real decorrido em milissegundos
  status: ChecklistLimpezaStatus;
  etapaAtualLiberada: number; // 1 a 8
  etapas: Record<number, RegistroEtapaLimpeza>;
  // Liberação da Linha para Recebimento / Aprovação Final (Etapa 8)
  linhaAptaParaRecebimento?: boolean;
  liberacaoRecebimento?: AprovacaoLiberacaoRecebimento;
  aprovacaoFinal?: AprovacaoFinalFilipe;
  historicoAprovacoes?: AprovacaoFinalFilipe[];
  cicloAprovacao: number; // Inicia em 1, incrementado a cada solicitação de correção
  notificacaoFilipeEnviadaCiclo?: number; // Armazena qual ciclo já disparou alerta para evitar duplicidade
  historico: HistoricoEventoLimpeza[];
  criadoEm: string; // ISO string
  atualizadoEm: string; // ISO string
}

export const ETAPAS_RECEBIMENTO_CONFIG: EtapaLimpezaDef[] = [
  {
    numero: 1,
    titulo: 'Verificação inicial da limpeza da linha',
    descricao: 'Abrir a moega e inspecionar minuciosamente as condições iniciais de limpeza da linha antes de iniciar as intervenções.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 2,
    titulo: 'Limpeza externa da moega e varrição do chão',
    descricao: 'Realizar a limpeza da estrutura externa da moega e varrer completamente o piso ao redor da área de recebimento.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza externa da moega e varrição completa do chão na área de recebimento'
  },
  {
    numero: 3,
    titulo: 'Limpeza interna da moega',
    descricao: 'Executar a limpeza profunda das paredes internas e do fundo da moega para remoção de resíduos acumulados.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando o interior limpo da moega sem resíduos de café'
  },
  {
    numero: 4,
    titulo: 'Limpeza do pé do elevador',
    descricao: 'Abrir e limpar detalhadamente o pé do elevador de canecas, eliminando grãos retidos e poeira.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza e desobstrução do pé do elevador'
  },
  {
    numero: 5,
    titulo: 'Limpeza da caixa com os batedores',
    descricao: 'Limpar a caixa com os batedores e recolher todo o resíduo e película removido durante o processo.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto nítida do resíduo removido durante a limpeza da caixa de batedores'
  },
  {
    numero: 6,
    titulo: 'Limpeza dos ímãs da balança e embegadeira',
    descricao: 'Descontaminar os ímãs de segurança da balança e embegadeira, removendo partículas ferrosas retidas.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza e desimpregnação dos ímãs da balança e embegadeira'
  },
  {
    numero: 7,
    titulo: 'Organização dos materiais e utensílios',
    descricao: 'Confirmar que todos os materiais, utensílios, vassouras, pás e ferramentas foram devidamente higienizados e organizados antes do encerramento.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 8,
    titulo: 'Aprovação final e liberação da linha',
    descricao: 'Conferência técnica final, aprovação e liberação oficial da linha para operação.',
    tipo: 'check_aprovacao',
    fotoObrigatoria: false
  }
];

export const ETAPAS_REBENEFICIO_CONFIG: EtapaLimpezaDef[] = [
  {
    numero: 1,
    titulo: 'Limpar os pés dos elevadores',
    descricao: 'Executar a limpeza detalhada dos pés dos elevadores de canecas da linha de rebenefício, eliminando resíduos e poeira.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 2,
    titulo: 'Limpar as moegas',
    descricao: 'Realizar a limpeza e aspiração das moegas da linha de rebenefício para desobstrução completa.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 3,
    titulo: 'Limpar os peneirões (Simples)',
    descricao: 'Executar a limpeza simples dos peneirões para remoção de impurezas e resíduos superficiais.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 4,
    titulo: 'Limpar os peneirões (Completa)**',
    descricao: 'Executar a limpeza completa e minuciosa dos peneirões da linha de rebenefício.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 5,
    titulo: 'Limpar o catador de pedras',
    descricao: 'Inspecionar e limpar o catador de pedras, removendo pedras, impurezas pesadas e resíduos.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 6,
    titulo: 'Limpar as tulhas e balões',
    descricao: 'Efetuar a limpeza e desobstrução das tulhas e dos balões de armazenamento intermediário.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 7,
    titulo: 'Limpar as mesas dessimétricas',
    descricao: 'Realizar a higienização e limpeza técnica das mesas dessimétricas da linha de rebenefício.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 8,
    titulo: 'Limpar a máquina selecionadora de grãos',
    descricao: 'Inspecionar e higienizar a máquina selecionadora de grãos para assegurar a pureza da classificação.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 9,
    titulo: 'Limpar imãs das máquinas e da balança embegadeira',
    descricao: 'Limpar e descontaminar os ímãs de retenção das máquinas e da balança embegadeira.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 10,
    titulo: 'Teste Simples de Imã ***',
    descricao: 'Executar o teste simples de eficiência, aderência e atração magnética dos ímãs de segurança.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 11,
    titulo: 'Verificar a limpeza do BAG de ensaque',
    descricao: 'Conferir minuciosamente as condições de limpeza e integridade do BAG de ensaque antes do enchimento.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 12,
    titulo: 'Registro fotográfico',
    descricao: 'Registro fotográfico obrigatório com envio de evidência fotográfica comprovando a limpeza concluída da linha de rebenefício.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a conclusão e conformidade da limpeza da linha de rebenefício',
    destaque: true
  }
];

export const ETAPAS_EXPEDICAO_CONFIG: EtapaLimpezaDef[] = [
  {
    numero: 1,
    titulo: 'Limpar os pés dos elevadores',
    descricao: 'Executar a limpeza detalhada dos pés dos elevadores de canecas da expedição, retirando resíduos.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 2,
    titulo: 'Limpar as moegas',
    descricao: 'Realizar a limpeza e aspiração das moegas da área de expedição.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 3,
    titulo: 'Limpar as tulhas e balões',
    descricao: 'Efetuar a limpeza e desobstrução das tulhas e balões de expedição.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 4,
    titulo: 'Limpar imãs do maquinário e da balança embegadeira',
    descricao: 'Limpar e descontaminar os ímãs do maquinário e da balança embegadeira de expedição.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 5,
    titulo: '**Teste Imã',
    descricao: 'Realizar o teste de eficiência magnética e verificação dos ímãs de retenção.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 6,
    titulo: 'Limpar o estufador (quando aplicável)',
    descricao: 'Realizar a limpeza e higienização do estufador na linha de expedição quando aplicável.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 7,
    titulo: 'Limpar a Dala transportadora (quando aplicável)',
    descricao: 'Efetuar a limpeza e verificação da Dala transportadora quando aplicável ao carregamento.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 8,
    titulo: 'Varrer o chão',
    descricao: 'Varrer completamente o piso de toda a área de expedição e pátio de movimentação.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 9,
    titulo: 'Organizar os utensílios, baldes, bacias, sacos de amostra, vassouras, etc.',
    descricao: 'Organizar e guardar utensílios, baldes, bacias, sacos de amostra, vassouras e demais ferramentas de trabalho.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 10,
    titulo: 'Verificar a limpeza do BAG de ensaque (se aplicável)',
    descricao: 'Inspecionar a limpeza e condições do BAG de ensaque na expedição quando aplicável à operação.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 11,
    titulo: 'Registro fotográfico',
    descricao: 'Registro fotográfico obrigatório com envio de evidência fotográfica comprovando a limpeza concluída da expedição.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a conclusão e conformidade da limpeza da área de expedição',
    destaque: true
  }
];

export const ETAPAS_LIMPEZA_CONFIG: EtapaLimpezaDef[] = ETAPAS_RECEBIMENTO_CONFIG;

export const LINHAS_ARMAZEM_PRESET = [
  'Recebimento',
  'Rebenefício',
  'Expedição'
] as const;

export type LinhaOperacaoArmazem = typeof LINHAS_ARMAZEM_PRESET[number];

/**
 * Normaliza e identifica com segurança a linha de operação correspondente,
 * garantindo compatibilidade retroativa com registros legados do sistema.
 */
export function normalizarLinhaOperacao(linha?: string): LinhaOperacaoArmazem {
  if (!linha) return 'Rebenefício';
  const l = linha.trim().toLowerCase();
  if (l.includes('recebimento') || l.includes('moega')) return 'Recebimento';
  if (l.includes('expedi')) return 'Expedição';
  if (l.includes('rebenef') || l.includes('geral') || l.includes('descascador') || l.includes('catador') || l.includes('balan') || l.includes('peneira')) return 'Rebenefício';
  return 'Rebenefício';
}

/**
 * Retorna as etapas específicas correspondentes a cada linha do armazém:
 * - Recebimento: 8 etapas com aprovação final
 * - Rebenefício: 12 etapas com registro fotográfico obrigatório e em destaque no item 12
 * - Expedição: 11 etapas com registro fotográfico obrigatório e em destaque no item 11
 */
export function getEtapasLimpezaConfigPorLinha(linha?: string): EtapaLimpezaDef[] {
  const norm = normalizarLinhaOperacao(linha);
  if (norm === 'Recebimento') return ETAPAS_RECEBIMENTO_CONFIG;
  if (norm === 'Expedição') return ETAPAS_EXPEDICAO_CONFIG;
  return ETAPAS_REBENEFICIO_CONFIG;
}

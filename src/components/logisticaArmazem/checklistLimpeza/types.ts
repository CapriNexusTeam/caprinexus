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
}

export interface FotoAnexo {
  id: string;
  url: string; // Base64 data URL ou URL da imagem
  nomeArquivo: string;
  enviadoEm: string; // ISO string
  tamanhoBytes?: number;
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
  concluida: boolean;
  statusEtapa: EtapaStatus;
  lote?: string;
  responsavel?: string;
  responsavelId?: string;
  responsavelUsername?: string;
  dataHoraConclusao?: string; // ISO string
  foto?: FotoAnexo;
  fotos?: FotoAnexo[];
  observacoes?: string;
  motivoReprovacao?: string;
  // Campos específicos Etapa 2
  respostaDiaAnterior?: 'SIM' | 'NAO';
  // Rastreabilidade de validação automática por continuidade da limpeza anterior (Etapas 2 a 6)
  validadaAutomaticamente?: boolean;
  checklistOrigemId?: string;
  loteOrigem?: string;
  dataOrigem?: string;
  // Campos específicos Etapa 8
  tipoLimpeza?: 'SUPERFICIAL' | 'COMPLETA';
  itensLimpezaCompleta?: Record<string, ItemLimpezaCompletaEtapa8>;
}

/**
 * Retorna com segurança todas as fotos anexadas a uma etapa,
 * suportando tanto o array múltiplo 'fotos' quanto o campo legado 'foto'.
 */
export function getFotosEtapa(reg?: RegistroEtapaLimpeza | null): FotoAnexo[] {
  if (!reg) return [];
  if (Array.isArray(reg.fotos) && reg.fotos.length > 0) {
    return reg.fotos;
  }
  if (reg.foto && reg.foto.url) {
    return [reg.foto];
  }
  return [];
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
  status: ChecklistLimpezaStatus;
  etapaAtualLiberada: number; // 1 a 8
  etapas: Record<number, RegistroEtapaLimpeza>;
  // Liberação da Linha para Recebimento (Etapa 7)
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

export const ETAPAS_LIMPEZA_CONFIG: EtapaLimpezaDef[] = [
  {
    numero: 1,
    titulo: 'Organização dos utensílios',
    descricao: 'Confirmar que todos os utensílios, vassouras, pás e ferramentas estão organizados e prontos antes do início da limpeza.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 2,
    titulo: 'Limpeza após o último recebimento do dia anterior',
    descricao: 'Verificar se a limpeza foi realizada após o último recebimento do dia anterior com comprovação fotográfica e validação de registros.',
    tipo: 'check',
    fotoObrigatoria: false
  },
  {
    numero: 3,
    titulo: 'Limpeza externa da moega e varrição do chão',
    descricao: 'Realizar a limpeza da estrutura externa da moega e varrer completamente o piso ao redor da área de descarga.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza externa da moega e varrição completa do chão'
  },
  {
    numero: 4,
    titulo: 'Limpeza interna da moega',
    descricao: 'Executar a limpeza profunda das paredes internas e do fundo da moega para remoção de resíduos acumulados.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando o interior limpo da moega sem resíduos de café'
  },
  {
    numero: 5,
    titulo: 'Limpeza do pé do elevador',
    descricao: 'Abrir e limpar detalhadamente o pé do elevador de canecas, eliminando grãos retidos e poeira.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza e desobstrução do pé do elevador'
  },
  {
    numero: 6,
    titulo: 'Limpeza da caixa com os batedores',
    descricao: 'Limpar a caixa com os batedores e recolher todo o resíduo/película removido durante o processo.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto nítida do resíduo removido durante a limpeza da caixa de batedores'
  },
  {
    numero: 7,
    titulo: 'Limpeza dos ímãs e Liberação da Linha',
    descricao: 'Descontaminar os ímãs de segurança da balança/embegadeira e aprovação autorizada para liberação da linha para recebimento.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza e desimpregnação dos ímãs'
  },
  {
    numero: 8,
    titulo: 'Limpeza após o último recebimento',
    descricao: 'Registro da limpeza realizada após o último recebimento: Superficial ou Completa.',
    tipo: 'check_aprovacao',
    fotoObrigatoria: false
  }
];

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

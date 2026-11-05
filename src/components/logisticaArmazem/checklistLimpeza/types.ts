export type ChecklistLimpezaStatus =
  | 'EM_ANDAMENTO'
  | 'AGUARDANDO_APROVACAO'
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
    titulo: 'Verificação inicial da limpeza da linha',
    descricao: 'Abrir a moega e inspecionar minuciosamente as condições iniciais de limpeza da linha antes de iniciar as intervenções.',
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
    titulo: 'Limpeza dos ímãs da balança/embegadeira',
    descricao: 'Descontaminar os ímãs de segurança da balança/embegadeira, removendo partículas ferrosas retidas.',
    tipo: 'foto',
    fotoObrigatoria: true,
    orientacaoFoto: 'Foto comprovando a limpeza e desimpregnação dos ímãs'
  },
  {
    numero: 8,
    titulo: 'Conferência Técnica e Aprovação Final',
    descricao: 'Conferência técnica e parecer de liberação da linha (seção opcional).',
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

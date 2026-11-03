export type ChecklistLimpezaStatus =
  | 'EM_ANDAMENTO'
  | 'AGUARDANDO_APROVACAO'
  | 'APROVADO'
  | 'REPROVADO';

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
  responsavel?: string;
  dataHoraConclusao?: string; // ISO string
  foto?: FotoAnexo;
  observacoes?: string;
}

export interface AprovacaoFinalFilipe {
  conferidoPorFilipe: boolean;
  nomeAprovador: string; // "Filipe"
  dataHora: string; // ISO string
  parecer?: string;
  decisao: 'APROVADO' | 'SOLICITADA_CORRECAO';
}

export interface ChecklistLimpezaLinha {
  id: string;
  dataExecucao: string; // YYYY-MM-DD
  linha: string; // ex: "Linha 01 - Rebenefício", "Linha 02", etc.
  responsavelLimpeza: string;
  horarioInicio: string; // HH:mm
  horarioConclusao?: string; // HH:mm
  status: ChecklistLimpezaStatus;
  etapas: Record<number, RegistroEtapaLimpeza>;
  aprovacaoFinal?: AprovacaoFinalFilipe;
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
    titulo: 'Limpeza final da linha e aprovação do Filipe',
    descricao: 'O responsável pela limpeza atesta a conclusão de todo o processo e o encarregado Filipe realiza a conferência técnica final e aprovação.',
    tipo: 'check_aprovacao',
    fotoObrigatoria: false
  }
];

export const LINHAS_ARMAZEM_PRESET = [
  'Linha 01 — Rebenefício Geral',
  'Linha 02 — Descascador e Catador',
  'Linha 03 — Balança e Embegadeira',
  'Linha 04 — Moega de Recebimento',
  'Linha 05 — Pré-Limpeza e Peneiras'
];

export type TipoOperacaoPatio = 
  | 'A Definir'
  | 'Recebimento Próprio'
  | 'Recebimento Terceiros'
  | 'Expedição Mercado Interno'
  | 'Expedição Contêiner'
  | 'Expedição Container';

export const isOperacaoContainer = (op?: string): boolean => {
  if (!op) return false;
  const s = op.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.includes('container') || s.includes('conteiner');
};

export type StatusEtapaPatio = 
  | 'Portaria'
  | 'Balança'
  | 'Armazém'
  | 'Qualidade'
  | 'Liberação'
  | 'Finalizado';

export type ForracaoStatus = 'Sim' | 'Não' | 'Pendente';

export type CategoriaFotoPortaria =
  | 'frente'
  | 'traseira'
  | 'lateral_direita'
  | 'lateral_esquerda'
  | 'tanque'
  | 'outros';

export interface FotoEvidencia {
  id: string;
  tipo: 'frente' | 'lateral' | 'lacre' | 'carga' | 'inspecao' | 'documento' | 'outro' | 'traseira' | 'lateral_direita' | 'lateral_esquerda' | 'tanque' | 'outros' | string;
  categoria?: CategoriaFotoPortaria | string;
  url: string;
  descricao: string;
  data: string;
  uploadedAt?: string;
  timestamp?: string;
  label?: string;
  type?: string;
}

export interface VeiculoPatio {
  id: string;
  placa: string;
  cavalo?: string;
  carreta?: string;
  motorista: string;
  cpf?: string;
  whatsapp?: string;
  transportadora: string;
  origem?: string;
  destino?: string;
  operacao: TipoOperacaoPatio;
  tipoCafe?: string;
  tipoProdutoCarga?: 'Café' | 'Sacaria' | 'Outros' | string;
  descricaoProdutoCarga?: string;
  forracao: ForracaoStatus;
  embarcadorExigeValidacao: boolean;
  embarcadorAprovado?: boolean;
  doca?: string;
  status: StatusEtapaPatio;
  bloqueado: boolean;
  motivoBloqueio?: string;
  dataEntrada: string;
  horaEntrada: string;
  dataSaida?: string;
  horaSaida?: string;
  ultimaPesagem?: string;
  auditoriaHistorico?: Array<{
    etapa: string;
    responsavel: string;
    dataHora: string;
    transicao: string;
    observacao?: string;
  }>;
  fotos: FotoEvidencia[];
  checklistsConcluidos: Record<string, boolean>;
  observacoes?: string;
  criadoEm: string;
}

export type PerfilAcessoChecklist = 
  | 'portaria'
  | 'balanca'
  | 'armazem'
  | 'qualidade'
  | 'logistica';

export interface ItemChecklistConfig {
  id: string;
  texto: string;
  bloqueante: boolean;
  obrigatorio?: boolean;
  exigeFoto?: boolean;
  tipoResposta?: 'boolean' | 'select' | 'text';
  opcoes?: string[];
  orientacao?: string;
}

export interface RespostaChecklist {
  aprovado?: boolean;
  valorTexto?: string;
  fotos?: FotoEvidencia[];
  observacao?: string;
}

export interface RegistroChecklistAcesso {
  id: string;
  acesso: PerfilAcessoChecklist;
  veiculoId?: string;
  placa?: string;
  motorista?: string;
  data: string;
  responsavel: string;
  respostas: Record<string, RespostaChecklist>;
  bloqueanteReprovado: boolean;
  concluido: boolean;
  observacaoGeral?: string;
  fotos: FotoEvidencia[];
  criadoEm: string;
}

export interface PdfVinculadoItem {
  id: string;
  nome: string;
  tamanho: number;
  url?: string;
  base64?: string;
  dataUpload: string;
  scanned?: boolean;
  quantity?: number | null;
  netWeight?: number | null;
  grossWeight?: number | null;
  packagingWeight?: number | null;
  status?: 'sucesso' | 'parcial' | 'digitalizado' | 'erro' | 'pendente' | 'processando';
  camposNaoReconhecidos?: string[];
  numeroRomaneio?: string;
  lote?: string;
}

export interface DocumentacaoEmbarque {
  id: string;
  status?: 'rascunho' | 'finalizado';
  movementType: 'Entry / Entrada' | 'Exit / Saída';
  contract: string;
  reference: string;
  booking: string;
  vessel: string;
  destination: string;
  oic: string;
  container: string;
  temporarySeal: string;
  finalSeal: string;
  truck: string;
  trailer: string;
  quantity: number | '';
  unit: string;
  netWeight: number | '';
  grossWeight?: number | ''; // Peso Bruto total apurado (kg)
  packagingWeight?: number | ''; // Peso total das embalagens (kg)
  averageWeight?: number | ''; // Média de peso
  biTrem?: string; // Placa do Bi-Trem
  driverCpf?: string; // CPF do motorista
  numeroRomaneio?: string; // Número oficial do Romaneio
  tipoEmbalagem?: string; // Tipo de embalagem (ex: Polipropileno 60kg)
  qtdEmbalagens?: number | ''; // Quantidade de embalagens
  client?: string; // Cliente / Destinatário
  depositante?: string; // Depositante do café
  carrier: string;
  driver: string;
  location: string;
  date: string;
  customerEmail: string;
  containerChecklist: Record<string, any>;
  comments?: string;
  checkerName?: string;
  driverSignName?: string;
  photos: FotoEvidencia[];

  // Separação estrita dos 4 tipos de data:
  criadoEm: string; // 1. Data de criação: quando o registro foi efetivamente criado (ISO)
  dataCriacao?: string; // Alias seguro para criadoEm
  dataLancamento?: string; // 2. Data de lançamento: quando a documentação foi efetivamente lançada (ISO)
  dataFinalizacao?: string; // 3. Data de finalização: quando o processo foi efetivamente finalizado (ISO)
  atualizadoEm?: string; // 4. Data de atualização: quando alguma informação foi modificada (ISO)
  dataAtualizacao?: string; // Alias seguro para atualizadoEm
  precisaConferenciaData?: boolean; // Flag de auditoria caso a data histórica necessite conferência do usuário

  salvoPor?: string;
  lancadoPor?: string;
  finalizadoPor?: string;

  // Responsabilidade original e permanente pelo upload/criação:
  criadoPorId?: string;
  criadoPorNome?: string;
  dataUpload?: string;
  uploadPorId?: string;
  uploadPorNome?: string;

  // Metadados e status do processamento do PDF:
  pdfOrigemNome?: string;
  pdfOrigemTamanho?: number;
  pdfOrigemBase64?: string;
  pdfOrigemUrl?: string;
  pdfsVinculados?: PdfVinculadoItem[];
  statusLeituraPdf?: 'pendente' | 'processando' | 'sucesso' | 'parcial' | 'erro' | 'digitalizado';
  camposNaoReconhecidos?: string[];

  // Trilha de auditoria e histórico de eventos do documento:
  historicoEventos?: Array<{
    evento: string;
    usuario: string;
    usuarioId?: string;
    dataHora: string;
    detalhes?: string;
  }>;

  // Exclusão Lógica e Rastreabilidade:
  excluido?: boolean;
  excluidoEm?: string;
  excluidoPor?: string;
  motivoExclusao?: string;
}

export interface CadastroMotoristaHistorico {
  placa: string;
  motorista: string;
  cpf?: string;
  whatsapp?: string;
  transportadora?: string;
  cavalo?: string;
  carreta?: string;
  ultimaVisita: string;
}

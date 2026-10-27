export type TipoOperacaoPatio = 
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
  criadoEm: string;
  atualizadoEm?: string;
  salvoPor?: string;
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

// src/components/logisticaArmazem/aiMonitor/types.ts
// Modelos de dados oficiais do Logística AI Monitor (CAPRI NEXUS / TALOS)
// Refatoração Corporativa Microsoft 365, Azure AD, Graph API & Power BI REST API

export type StatusBooking = 'Pendente' | 'Confirmado' | 'Cancelado';
export type StatusAmostra = 'Pendente' | 'Em Análise' | 'Aprovada' | 'Reprovada';
export type StatusMarcacao = 'Pendente' | 'Em Andamento' | 'Aprovado' | 'Rejeitado';
export type StatusSI = 'Aguardando' | 'Recebida' | 'Emitida' | 'Validada';
export type StatusCafePronto = 'Sim' | 'Não' | 'Parcial';
export type StatusFumigacao = 'Pendente' | 'Agendada' | 'Realizada' | 'Dispensada';
export type NivelRisco = 'BAIXO' | 'MEDIO' | 'ALTO';

export type EtapaPendencia = 
  | 'booking' 
  | 'amostra' 
  | 'marcacao' 
  | 'si' 
  | 'cafe_pronto' 
  | 'fumigacao' 
  | 'estufagem';

export interface ResponsavelEtapa {
  id: string;
  etapa: EtapaPendencia;
  tituloEtapa: string;
  nome: string;
  email: string;
  whatsapp: string; // Formato +5514999999999
  cargo?: string;
  departamento?: string;
  supervisorNome?: string;
  supervisorEmail?: string;
  supervisorWhatsapp?: string;
  gerenteNome?: string;
  gerenteEmail?: string;
  gerenteWhatsapp?: string;
}

export interface PendenciaContrato {
  etapa: EtapaPendencia;
  descricao: string;
  dataIdentificacao: string; // YYYY-MM-DD
  diasAberto: number;
  criticidade: 'NORMAL' | 'ESCALONADA' | 'CRITICA';
  responsavelNome: string;
  responsavelEmail: string;
  responsavelWhatsapp: string;
}

export interface ContratoLogistico {
  id: string;
  numeroContrato: string; // Ex: "25487"
  numeroVenda?: string;
  cliente: string;
  destino: string;
  portoEmbarque: string;
  quantidadeSacas: number;
  tipoCafe: string; // Ex: "Café Arábica Especial Catuaí Vermelho"
  
  // Datas Operacionais
  dataCriacao: string;
  dataEstufagemPrevista: string; // YYYY-MM-DD
  dataEstufagemRealizada?: string;
  etd: string; // Estimated Time of Departure (YYYY-MM-DD)
  eta?: string; // Estimated Time of Arrival (YYYY-MM-DD)

  // Documentação e Rastreamento
  bl?: string;
  invoice?: string;
  proforma?: string;

  // Status das 7 Etapas Regulamentadas
  statusBooking: StatusBooking;
  statusAmostra: StatusAmostra;
  statusMarcacao: StatusMarcacao;
  statusSI: StatusSI;
  statusCafePronto: StatusCafePronto;
  statusFumigacao: StatusFumigacao;
  
  // Risco e Diagnóstico Calculados
  diasAteEtd: number;
  nivelRisco: NivelRisco;
  pendenciasAtivas: PendenciaContrato[];
  observacoes?: string;
  ultimaVerificacao: string;
}

// ----------------------------------------------------
// INTEGRAÇÃO MICROSOFT 365 & AZURE AD (ENTRA ID)
// ----------------------------------------------------

export interface MicrosoftAuthConfig {
  clientId: string;
  tenantId: string;
  redirectUri: string;
  scopes: string[];
}

export interface MicrosoftUserSession {
  userId: string;
  nome: string;
  email: string;
  cargo?: string;
  tenantId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // timestamp
  autenticadoEm: string;
}

export interface MicrosoftAccountProfile {
  id: string;
  displayName: string;
  mail: string;
  userPrincipalName: string;
  jobTitle?: string;
  active: boolean;
}

// ----------------------------------------------------
// POWER BI REST API & DESCOBERTA DE FONTES
// ----------------------------------------------------

export interface PowerBiWorkspace {
  id: string;
  name: string;
  isReadOnly: boolean;
  isOnDedicatedCapacity: boolean;
}

export interface PowerBiReport {
  id: string;
  name: string;
  datasetId: string;
  webUrl: string;
  embedUrl: string;
}

export interface PowerBiDataset {
  id: string;
  name: string;
  configuredBy?: string;
  isRefreshable: boolean;
  webUrl?: string;
}

export type TipoOrigemPrimaria = 
  | 'SHAREPOINT' 
  | 'ONEDRIVE' 
  | 'EXCEL_ONLINE' 
  | 'SQL_SERVER' 
  | 'AZURE_SQL' 
  | 'DATAFLOW' 
  | 'API_EXTERNA' 
  | 'DATASET_NATIVO'
  | 'DESCONHECIDA';

export interface DiscoveredDataSource {
  tipo: TipoOrigemPrimaria;
  connectionString?: string;
  datasourceType?: string;
  caminhoOuUrl?: string;
  servidor?: string;
  bancoDados?: string;
  tabelaOuSheet?: string;
  prioridadeOrigem: boolean;
}

export interface PowerBiRefreshInfo {
  id: string;
  refreshType: string;
  startTime: string;
  endTime?: string;
  status: 'Completed' | 'Failed' | 'InProgress' | 'Unknown';
  serviceExceptionJson?: string;
}

// ----------------------------------------------------
// MICROSOFT GRAPH API
// ----------------------------------------------------

export interface GraphDriveItem {
  id: string;
  name: string;
  size?: number;
  webUrl: string;
  isFolder: boolean;
  lastModifiedDateTime: string;
}

export interface GraphSharePointSite {
  id: string;
  displayName: string;
  webUrl: string;
  description?: string;
}

export interface GraphSharePointList {
  id: string;
  displayName: string;
  webUrl: string;
  description?: string;
}

export interface GraphEmailPayload {
  toRecipients: string[];
  ccRecipients?: string[];
  subject: string;
  htmlBody: string;
  saveToSentItems?: boolean;
}

// ----------------------------------------------------
// AUDITORIA E HISTÓRICO DE COBRANÇAS
// ----------------------------------------------------

export interface RegistroHistoricoAlerta {
  id: string;
  dataHora: string;
  tipoCanal: 'WHATSAPP' | 'EMAIL' | 'GRUPO_WHATSAPP';
  destinatario: string;
  contato: string;
  assuntoOuResumo: string;
  contratosCitados: string[];
  enviadoPor: string;
  status: 'ENVIADO' | 'PENDENTE' | 'FALHA';
}

export interface AuditoriaCobrancaEvento {
  id: string;
  timestamp: string;
  contratoNumero: string;
  cliente: string;
  etapa: EtapaPendencia;
  descricaoPendencia: string;
  responsavelNome: string;
  responsavelEmail: string;
  responsavelWhatsapp?: string;
  canal: 'M365_GRAPH_EMAIL' | 'WHATSAPP_DIRETO' | 'WHATSAPP_GRUPO' | 'META_WHATSAPP_CLOUD';
  statusEntrega: 'ENVIADO' | 'ENTREGUE' | 'LIDO' | 'FALHA';
  nivelEscalonamento: 'DIA_1_RESPONSAVEL' | 'DIA_3_SUPERVISAO' | 'DIA_5_GERENCIA' | 'DIA_7_CRITICO';
  statusResolucao: 'PENDENTE' | 'RESOLVIDA';
  dataResolucao?: string;
  tempoAteResolucaoHoras?: number;
  observacoes?: string;
}

export interface ParecerIaExecutivo {
  dataGeracao: string;
  totalPendencias: number;
  contratosCriticos: string[];
  resumoExecutivo: string;
  principaisGargalos: string[];
  recomendacoes: string[];
  modeloUtilizado: string;
}

export interface FonteDadosPowerBi {
  tipo: 'ARQUIVO_PBIX' | 'LINK_WEB' | 'DEMO' | 'NENHUMA' | 'MICROSOFT_GRAPH' | 'POWERBI_REST_API';
  nomeArquivo?: string;
  tamanhoBytes?: number;
  dataImportacao?: string;
  linkPublico?: string;
  versaoPowerBi?: string;
  workspaceId?: string;
  workspaceName?: string;
  datasetId?: string;
  datasetName?: string;
  origemPrimaria?: DiscoveredDataSource;
  ultimaSincronizacao?: string;
  usuarioM365?: string;
}

export type PowerBiDatasource = DiscoveredDataSource;

export interface ConfigMonitorLogistica {
  linkPowerBi: string;
  horarioVerificacaoAutomatica: string; // "07:00"
  intervalosAgendamentoEmail?: string[]; // ["07:00", "12:00", "17:00"]
  intervaloAtualizacaoMinutos: number; // 60
  grupoWhatsappNome: string;
  grupoWhatsappNumero: string; // link ou identificador
  gerenteGeralEmail: string;
  gerenteGeralWhatsapp: string;
  responsaveis: Record<EtapaPendencia, ResponsavelEtapa>;
  ultimaAtualizacao?: string;
  fonteDados?: FonteDadosPowerBi;
  metaCloudApiToken?: string;
  metaPhoneNumberId?: string;
}

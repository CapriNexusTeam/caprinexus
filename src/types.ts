
import { Timestamp } from 'firebase/firestore';
import { AvatarConfig } from './types/avatar';

export type UserRole = 'requester' | 'manutencao' | 'admin' | 'control' | 'qualidade' | 'portaria' | 'balanca' | 'armazem' | 'logistica';

export type View = 
  | 'welcome'
  | 'dashboard' 
  | 'list' 
  | 'new_ticket' 
  | 'my_tickets' 
  | 'auditing'
  | 'backup'
  | 'user_management'
  | 'calendar'
  | 'inventory_list'
  | 'maintenance_plans'
  | 'preventive_maintenance'
  | 'reports'
  | 'projects'
  | 'recycle_bin'
  | 'guias'
  | 'new_guia'
  | 'boletim_producao'
  | 'nc_ac'
  | 'nc_ac2'
  | 'almoxarifado'
  | 'consumo_glp'
  | 'fog'
  | 'horas_extras'
  | 'cadastro_colaboradores'
  | 'ordens_servico'
  | 'plano_acao'
  | 'inventario_patrimonial'
  | 'movimentacao_carga'
  | 'cafe_terceiros'
  | 'absenteismo'
  | 'logistica_armazem'
  | 'patio_logistica'
  | 'patio_checklist_portaria'
  | 'patio_checklist_logistica'
  | 'patio_checklist_qualidade'
  | 'patio_checklist_armazem'
  | 'patio_checklist_balanca'
  | 'produtividade_operacional'
  | 'logistica_balanca'
  | 'controle_lotes'
  | 'calculadora_paletizacao'
  | 'nuvem_ideias'
  | 'controle_goteiras'
  | 'avaliacao_desempenho'
  | 'classificacao_rebeneficio'
  | 'classificacao_registro'
  | 'classificacao_fila'
  | 'classificacao_necessidade_compra'
  | 'teste'
  | 'ativos'
  | 'assets_list'
  | 'assets_create'
  | 'notifications'
  | 'em_revisao'
  | 'despesas_viagem'
  | 'rdv';

// --- NEW TICKET TYPES FOR REDESIGN ---
export type TicketStatus = 'ABERTO' | 'EM_ANDAMENTO' | 'AGUARDANDO' | 'PENDENTE_VALIDACAO' | 'FINALIZADA';
export type TicketPriority = 'BAIXA' | 'MÉDIA' | 'ALTA' | 'URGENTE';
export type TicketCategory = 'TÉCNICA' | 'FINANCEIRA' | 'OPERACIONAL' | 'SUGESTÃO' | 'OUTROS';
export type MaintenanceType = 'corretiva' | 'preventiva' | 'preditiva' | 'outros';


// --- WAREHOUSE & PRODUCTION BULLETIN TYPES ---
export type WarehouseSector = 'RECEBIMENTO' | 'REBENEFÍCIO' | 'EXPEDIÇÃO' | 'EMBALAGEM';

export type WarehouseActivity = 
  | 'RECEBIMENTO'
  | 'REBENEFÍCIO (PRODUÇÃO)'
  | 'REBENEFÍCIO (REPASSE)'
  | 'EMBALAGEM (STICKERS / VDP)'
  | 'EXPEDIÇÃO (PILHA SIMPLES)'
  | 'EXPEDIÇÃO (ENSAQUE)'
  | 'EXPEDIÇÃO (EMBARQUE)'
  | 'EMBALAGEM (COLETA / VÁCUO)'
  // Tipos legados para retrocompatibilidade com dados já salvos
  | 'EXPEDIÇÃO'
  | 'PILHA SIMPLES'
  | 'EXPEDIÇÃO DO PACKING'
  | 'EXPEDIÇÃO DO BOX'
  | 'TICKER BPP'
  | 'APLICAÇÃO DE VDP'
  | 'APLICAÇÃO DE STICKERS'
  | 'COLETA'
  | 'VÁCUO'
  | 'PILHA SIMPLES (LIGA)'
  | 'ENSAQUE'
  | 'EMBARQUE';

export type ProductionStopType = 'Planejada' | 'Não Planejada';

export interface ProductionStopItem {
  id: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  durationMinutes: number;
  type: ProductionStopType;
  reason: string;
  createdAt?: string;
}

export interface ProductionEntry {
  id: string;
  data: string; // YYYY-MM-DD
  turno?: '1º' | '2º' | '3º' | string;
  horaEntrada?: string; // "07:30"
  horaIntervalo?: string; // "01:08"
  horaSaida?: string; // "17:30"
  jornadaTotal?: string; // "08:52"
  atividade: WarehouseActivity;
  setor: WarehouseSector;
  qtddSacas: number;
  numGuia: string;
  horasProducao: string; // "05:33"
  horasSemProducao: string; // "03:19"
  motivoParada?: string;
  paradas?: ProductionStopItem[];
  rendimentoInfo?: {
    bicaCorridaSacas?: number;
    cafePreparadoSacas?: number;
    percentualRendimento?: number;
    percentualQuebra?: number;
  };
  numColab: number;
  detalhes: string;
  tipoOperacao?: 'PROPRIA' | 'TERCEIRO';
  clienteTerceiro?: string;
  sacasPorHora?: number;
  taxaUtilizacao?: number;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  // --- Integração com Empilhadeiras & GLP ---
  empilhadeiraTag?: string;         // TAG do equipamento (ex: 'EMP-01', 'EMP-02')
  empilhadeiraNome?: string;        // Nome descritivo da empilhadeira
  empilhadeiraHoras?: string;       // Horas de utilização na atividade (formato "HH:MM", ex: "02:30")
  custoGlpEstimado?: number;        // Custo estimado de GLP alocado em R$
  // --- Preparação para Identificação Opcional de Colaboradores (Sem rateio forçado) ---
  colaboradoresAlocados?: string[]; // IDs ou nomes opcionais dos participantes
}

export interface EquipeDisponivelDia {
  data: string;                     // YYYY-MM-DD
  colaboradoresDisponiveis: number; // Headcount real do dia (colaboradores únicos presentes)
  jornadaPadraoHoras: number;       // Jornada padrão por colaborador (padrão 8.8h ou 8h)
  horasJornadaPadrao?: string;      // Formato HH:MM opcional (ex: "08:48" ou "08:00")
  observacoes?: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

// --- TIPAGENS DE SUGESTÕES E AUDITORIA DO REGISTRO OPERACIONAL ---

export type WarehouseSugestaoStatus = 'Pendente' | 'Aprovada' | 'Implementada' | 'Rejeitada' | 'PENDENTE' | 'APROVADA' | 'IMPLEMENTADA' | 'REJEITADA';

export interface WarehouseSugestao {
  id: string;
  titulo: string;
  descricao: string;
  setor: 'RECEBIMENTO' | 'REBENEFÍCIO' | 'EXPEDIÇÃO' | 'EMBALAGEM' | 'MANUTENÇÃO' | 'GERAL' | string;
  autor?: string;
  autorNome?: string;
  autorEmail?: string;
  status: WarehouseSugestaoStatus;
  data?: string; // YYYY-MM-DD
  hora?: string; // HH:mm
  dataHoraIso?: string;
  votos?: number;
  votosUsuarios?: string[];
  respostaAdmin?: string;
  respondidoPor?: string;
  respondidoEm?: string;
  criadoEm?: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

export type WarehouseLogAcao = 
  | 'CRIACAO' 
  | 'EDICAO' 
  | 'EXCLUSAO' 
  | 'IMPORTACAO' 
  | 'EXPORTACAO' 
  | 'FECHAMENTO' 
  | 'SEGURANCA' 
  | 'SUGESTAO';

export interface WarehouseLog {
  id: string;
  dataHora?: string;  // ISO
  timestamp?: string; // ISO
  data?: string;      // YYYY-MM-DD
  hora?: string;      // HH:mm
  usuario: string;
  acao: WarehouseLogAcao;
  titulo: string;
  detalhes?: string;
  entidade?: string;
  entidadeId?: string;
  registroId?: string;
}


export interface EnergyConsumption {
  id: string;
  ano: number;
  mes: string;
  consumoKwh: number;
  custoKwh?: number;
  custoTotal?: number;
  sacasMov: number;
  kwhPorSaca: number;
  custoPorSaca?: number;
  observacoes?: string;
}

export interface GasConsumption {
  id: string;
  data: string; // YYYY-MM-DD
  empilhadeira: string; // 'EMP 1' | 'EMP 2' | 'EMP 3'
  turno: string; // '1º Turno' | '2º Turno' | 'Integral'
  pesoCascoKg: number;
  densidadeKgL: number;
  litros: number;
  pesoLiquidoKg?: number;
  horasTrabalhadas: string; // "09:30"
  consumoLitrosHora: number;
  consumoKgHora: number;
  pesagemVazio?: { balanca: number; tara: number; };
  pesagemCheio?: { balanca: number; tara: number; gas: number; };
  qtdBujoes?: number;
  operador?: string;
  observacoes?: string;
}

export interface NonConformance {
  id: string;
  numeroNc: string;
  tipoDesvio: string;
  localSetor: string;
  status: 'EM TRATAMENTO' | 'EM ANÁLISE' | 'VERIFICAÇÃO DA EFICÁCIA' | 'ENCERRADA';
  data: string;
  gravidade?: 'BAIXA' | 'MÉDIA' | 'ALTA' | 'CRÍTICA';
  responsavel?: string;
  prazo?: string;
  acaoCorretiva?: string;
}

export type MaintenanceCategoryType = 
  | 'Preventiva'
  | 'Preditiva'
  | 'Corretiva'
  | 'Emergencial'
  | 'Melhoria / Instalação'
  | 'Predial / Infraestrutura'
  | 'Segurança'
  | 'Calibração';

export interface MaintenanceStat {
  tipo: MaintenanceCategoryType | string;
  abertas: number;
  concluidas: number;
  periodo?: string; // e.g. "Semana 34 / 2026", "Agosto / 2026"
  status?: 'ABERTAS' | 'CONCLUÍDAS';
  qtdd?: number;
}

// ------------------------------------

export interface Quote {
  vendor: string;
  value: number;
}

export interface Ticket {
  id: string;
  ticketNumber: number;
  title: string;
  description: string;
  requester: string;
  requesterEmail: string;
  sector: string;
  equipment: string;
  
  // --- UPDATED & NEW FIELDS ---
  categoria: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  responsavel?: string; // e.g., 'João Silva (TI)'
  departamento?: string;
  etiquetas?: string[];
  // -------------------------

  maintenanceType: MaintenanceType;
  maintenanceNature: 'interna' | 'terceiros';
  thirdPartyProvider?: string; // Nome da empresa ou prestador terceirizado
  cnpjEmpresa?: string;
  cost?: number;
  costObservations?: string; // Justificativa para o custo
  dueDate?: string; // YYYY-MM-DD format
  quotes?: Quote[];
  chosenQuoteIndex?: number;
  // Fix: Use v8 compatible Timestamp type
  createdAt: Date | Timestamp;
  updatedAt: Date | Timestamp;
  startedAt?: Date | Timestamp;
  workSummary?: string;
  totalTimeSpent?: number; // in milliseconds
  validadoPor?: string; // email of the user who validated the ticket
}

export interface Asset {
  id: string;
  name: string;
  tag?: string;
  model?: string;
  serial?: string;
  manufacturer?: string;
  location?: string;
  installDate?: string;
  warranty?: string;
  specs?: string;
  status: 'ativo' | 'inativo' | 'manutencao';
  // Fix: Use v8 compatible Timestamp type
  createdAt: Date | Timestamp;
}

export interface NotificationItem {
    id: number | string;
    message: string;
    type: 'success' | 'info' | 'warning' | 'error';
    title?: string;
}

// --- CENTRALIZED UNIFIED NOTIFICATION SYSTEM TYPES ---
export interface Acao {
  label: string;
  action: string; // e.g., 'VIEW_OS', 'VIEW_NC', 'VIEW_ALMOX'
}

export type NotificationCategory = 
  | 'OS' 
  | 'NC_AC' 
  | 'PLANO_ACAO' 
  | 'ALMOXARIFADO' 
  | 'HORAS_EXTRAS' 
  | 'GLP' 
  | 'FOG' 
  | 'INVENTARIO' 
  | 'SISTEMA';

export type NotificationSeverity = 'baixa' | 'media' | 'alta' | 'critica';
export type NotificationPriority = 'INFO' | 'ATENÇÃO' | 'IMPORTANTE' | 'CRÍTICA';

export interface TalosNotification {
  id: string;
  deduplicationKey?: string;
  tipo: string;
  modulo?: NotificationCategory | string;
  moduloLabel?: string;
  titulo: string;
  mensagem: string;
  destinatarios?: string[];
  prioridade: 'BAIXA' | 'MÉDIA' | 'ALTA' | 'URGENTE' | NotificationPriority;
  priority?: NotificationPriority;
  gravidade?: NotificationSeverity;
  dataCriacao: Date | string;
  dataExpiracao?: Date | string;
  prazo?: string;
  diasRestantes?: number;
  lida: boolean;
  readByUsers?: string[];
  dismissedByUsers?: string[];
  targetView?: View;
  targetTab?: string;
  acoes?: Acao[];
  dadosRelacionados?: { osId?: string | number; guiaId?: string; setor?: string; [key: string]: any };
}
// ------------------------------------

export interface AuditLog {
    id: string;
    userEmail: string;
    userRole: UserRole;
    action: string;
    details?: Record<string, any>;
    // Fix: Use v8 compatible Timestamp type
    createdAt: Timestamp;
}

// --- PERMISSIONS SYSTEM ---
// Updated to include all sidebar views and modules for granular RBAC control
export type AppModule = 
  | 'dashboard'
  | 'absenteismo'
  | 'horas_extras'
  | 'cadastro_colaboradores'
  | 'nuvem_ideias'
  | 'avaliacao_desempenho'
  | 'controle_goteiras'
  | 'boletim_producao'
  | 'movimentacao_carga'
  | 'cafe_terceiros'
  | 'classificacao_rebeneficio'
  | 'classificacao_registro'
  | 'classificacao_fila'
  | 'classificacao_necessidade_compra'
  | 'logistica_armazem'
  | 'patio_logistica'
  | 'patio_gestao'
  | 'patio_checklist_portaria'
  | 'patio_checklist_balanca'
  | 'patio_checklist_armazem'
  | 'patio_checklist_qualidade'
  | 'patio_checklist_logistica'
  | 'patio_documentacao'
  | 'produtividade_operacional'
  | 'logistica_balanca'
  | 'controle_lotes'
  | 'calculadora_paletizacao'
  | 'consumo_glp'
  | 'almoxarifado'
  | 'almoxarifado_armazem'
  | 'almoxarifado_embalagem'
  | 'almoxarifado_administrativo'
  | 'ordens_servico'
  | 'fog'
  | 'inventario_patrimonial'
  | 'nc_ac'
  | 'nc_ac2'
  | 'plano_acao'
  | 'auditing'
  | 'backup'
  | 'user_management'
  | 'em_revisao'
  | 'recycle_bin'
  | 'notifications'
  | 'welcome'
  | 'list'
  | 'new_ticket' 
  | 'my_tickets' 
  | 'inventory_list' 
  | 'ativos' 
  | 'maintenance_plans' 
  | 'preventive_maintenance' 
  | 'projects' 
  | 'teste' 
  | 'guias' 
  | 'reports' 
  | 'despesas_viagem'
  | 'rdv'
  | 'production' // Legacy/Grouping
  | 'assets' // Legacy/Grouping
  | 'admin'; // Legacy/Grouping

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'validate';

export interface UserPermissions {
  [key: string]: PermissionAction[]; // e.g., 'tickets': ['view', 'create']
}

export interface AppUser {
    id: string;
    username: string;
    email: string;
    role: UserRole;
    name?: string;
    displayName?: string;
    collaboratorId?: string;
    department?: string;
    createdAt?: any;
    criadoEm?: any;
    solicitadoEm?: string;
    cargo?: string;
    specialty?: string;
    dataAdmissao?: string;
    departamento?: string;
    status?: 'Ativo' | 'Inativo' | 'pending' | 'Pendente' | 'AGUARDANDO_LIBERACAO';
    forcePasswordChange?: boolean; // New flag for first login
    isMaster?: boolean;
    
    // Permission System
    useCustomPermissions?: boolean;
    permissions?: UserPermissions;
    allowedModules?: string[];
    specialCapabilities?: string[];
    
    // Favorites System
    favoriteAssets?: string[]; // IDs of favorite assets

    // Avatar Studio (Opcional)
    avatarConfig?: AvatarConfig | null;
    avatar_config_json?: string | null;

    // RDV Access Roles (Perfis de Acesso ao Módulo RDV)
    rdvAccess?: {
      viajante?: boolean;
      financeiro?: boolean;
    };

    // Solicitações de Acesso a Módulos/Abas
    requestedModules?: Array<{
      moduleKey: string;
      moduleLabel: string;
      requestedAt: string;
      status: 'PENDENTE' | 'APROVADO' | 'REJEITADO';
    }>;
    hasPendingAccessRequest?: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku?: string;
  quantity: number;
  minLevel: number;
  location?: string;
  // Fix: Use v8 compatible Timestamp type
  createdAt: Date | Timestamp;
}

export interface MaintenancePlan {
  id: string;
  name: string;
  assetId: string;
  assetName: string;
  triggerType: 'calendar' | 'usage';
  frequencyDays?: number;
  usageThreshold?: number;
  tasks: string[];
  // Fix: Use v8 compatible Timestamp type
  lastCompletedDate?: Date | Timestamp;
  createdAt: Date | Timestamp;
}

// --- NEW PROJECT MANAGEMENT TYPES ---

export type ProjectUser = Pick<AppUser, 'id' | 'username' | 'email'>;

export type ProjectType = 'PESSOAL' | 'COMPARTILHADO';
export type ProjectStatus = 'IDEA' | 'PLANNING' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED';
export type ProjectPhase = 'IDÉIA' | 'INÍCIO' | 'MEIO' | 'FIM';

export interface ProjectGoal {
  id: string;
  title: string;
  completed: boolean;
}

export interface Project {
  id: string;
  titulo: string;
  descricao: string;
  tipo: ProjectType;
  status: ProjectStatus;
  fase: ProjectPhase;
  proprietario: ProjectUser;
  colaboradores: ProjectUser[];
  memberIds: string[]; // For efficient Firestore queries
  dataCriacao: Date | Timestamp;
  dataPrazo: Date | Timestamp | null;
  tags: string[];
  cor: string; // hex
  progresso: number; // 0-100
  metas: ProjectGoal[];
}

// ------------------------------------

export interface RecycledItem {
    id: string; // ID in recycle_bin
    originalId: string;
    collectionPath: string; // e.g., 'tickets', 'assets'
    data: any; // Original JSON data
    itemType: string; // Display name for type e.g. 'Ordem de Serviço'
    displayTitle: string; // Display name for item e.g. 'OS-0001'
    deletedBy: string;
    // Fix: Use v8 compatible Timestamp type
    deletedAt: Timestamp | Date;
}

export interface GuiaItem {
  id: string;
  bagNumber?: number; // Número sequencial do bag na guia
  peneira: string;
  peso: number; // Kg do bag
  statusBag: string; // Ex: 'Conforme', 'Retrabalho', 'Não Conforme'
  startTime: Date | Timestamp; // Início do processamento deste bag
  endTime: Date | Timestamp; // Fim (quando clicou em concluir)
  
  // Novos campos de validação (Fev 2025)
  checkOk?: string; // O colaborador deve digitar "OK"
  observation?: string; // Observação opcional
  magnetChecked?: boolean; // Checagem de imã
  
  shift?: number; // Turno em que este bag foi produzido
  
  // Audit & Alert Fields (Mar 2025)
  createdBy?: string; // Email of user who created
  isFlagged?: boolean; // If edited by another user
  nonConformityDetails?: string; // Details if not ok
  modifiedBy?: string; // Email of user who modified the item
  editedBy?: string;
}

export interface GuiaClosingData {
  dustWeight: number; // Pó
  stoneWeight: number; // Pedra
  sampleWeight: number; // Amostras
  chaffWeight: number; // Quirela
  calculatedBreakageLimit: number; // Limite calculado (0.23%)
}

export interface Guia {
  id: string;
  name: string; // Número da OP/Guia
  description: string;
  status: 'em_espera' | 'ativa' | 'concluida';
  createdAt: Timestamp | Date;
  
  // Planejamento (Qualidade)
  quantidadeSacasPrevista?: number;
  pesoTotalPrevisto?: number;
  
  // Novos campos de Qualidade
  isCertified: boolean; // Café Certificado?
  serviceType: 'capricornio' | 'terceiros';
  thirdPartyName?: string; // Nome da empresa terceira
  tolerance?: string; // Tolerância (ex: torrões)
  
  // Novos Campos (Solicitação Fev/2025)
  lotType?: 'micro' | 'macro';
  isRepasse?: boolean;
  repasseReason?: string;

  // Execução (Colaborador)
  shift?: number; // Turno inicial (pode mudar durante a execução, o histórico fica nos itens)
  collaborator?: string; // Nome/Email do operador que iniciou
  startedAt?: Timestamp | Date;
  completedAt?: Timestamp | Date;
  
  // Produção Real
  items: GuiaItem[];
  pesoTotalReal: number; // Soma automática dos itens
  
  // Dados de Fechamento
  closingData?: GuiaClosingData;
}

export interface ReworkGuide {
  guideNumber: string;
  bags: number;
  reason: string;
}

export interface Downtime {
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  duration: number; // in hours
  reason: string;
}

export type BoletimType = 'rebeneficio' | 'recebimento' | 'pilha_simples' | 'ensaque' | 'embarque' | 'coleta';

export interface Boletim {
  id: string;
  date: Timestamp | Date;
  shift: 1 | 2 | 3;
  productionInBags: number;
  lotType?: 'macro' | 'micro';
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  workedHours: number; // in hours
  numberOfWorkers: number;
  workedGuides: string; 
  reworkGuides?: ReworkGuide[];
  downtime: Downtime[];
  observations?: string;
  createdAt: Timestamp | Date;
  type: BoletimType;
  hasThirdPartyTeam?: boolean;
  thirdPartyTeamCount?: number;
}

// --- NUVEM DE IDEIAS & MELHORIA CONTÍNUA ---
export type IdeiaStatus = 'EM_ANALISE' | 'APLICADA' | 'EM_IMPLANTACAO' | 'RECUSADA';

export type IdeiaSetor = 
  | 'Armazém'
  | 'Rebenefício / Silos'
  | 'Expedição'
  | 'Manutenção & Engenharia'
  | 'Qualidade & Laboratório'
  | 'Segurança do Trabalho (SESMT)'
  | 'Administrativo / Geral';

export type IdeiaBeneficio = 
  | 'Segurança & Ergonomia'
  | 'Redução de Custos & Desperdício'
  | 'Produtividade & Agilidade'
  | 'Qualidade & Padronização'
  | '5S & Organização Visual';

export interface NuvemIdeiaItem {
  id: string;
  problema: string;
  ideia: string;
  setor: IdeiaSetor;
  data: string; // YYYY-MM-DD
  colaborador: string;
  colaboradorEmail?: string;
  status: IdeiaStatus;
  acaoTomada?: string; // O que foi feito ou justificativa
  responsavelAcao?: string;
  dataAplicacao?: string; // YYYY-MM-DD
  beneficioEsperado: IdeiaBeneficio;
  votos?: number;
  anexos?: string[];
  createdAt?: string;
  updatedAt?: string;
}

// --- AVALIAÇÃO DE DESEMPENHO E METAS ---
export type CargoOperacional = 
  | 'Empilhadeirista'
  | 'Operador de Armazém'
  | 'Conferente'
  | 'Mecânico / Manutenção'
  | 'Eletricista de Manutenção'
  | 'Operações Gerais';

export type DesempenhoClassificacao = 
  | 'Supera as Expectativas'
  | 'Atende Plenamente'
  | 'Atende Parcialmente'
  | 'Abaixo do Esperado';

export interface MetaOperacionalItem {
  id: string;
  descricao: string;
  meta: number;
  realizado: number;
  unidade: string; // 'mov/h', '%', 'O.S', 'horas'
  atingimentoPercent: number;
  peso: number; // 1 a 10
  pontuacaoCalculada: number;
}

export interface CompetenciaItem {
  id: string;
  nome: string;
  categoria: 'Técnica' | 'Comportamental' | 'Segurança e Zelo' | 'Segurança & Zelo';
  descricao: string;
  nota: number; // 1 a 5
  peso: number; // 1 a 10
}

export interface AvaliacaoDesempenhoItem {
  id: string;
  colaboradorNome: string;
  colaboradorId?: string;
  cargo: CargoOperacional;
  setor: string;
  periodo: string; // Ex: '2026-09' ou '3º Trimestre 2026'
  dataAvaliacao: string; // YYYY-MM-DD
  gestorAvaliador: string;
  gestorEmail?: string;
  status: 'Rascunho' | 'Concluída' | 'Validada';
  
  // Metas e Competências
  metas: MetaOperacionalItem[];
  competencias: CompetenciaItem[];
  
  // Notas Finais
  notaMetas: number; // 0 a 100
  notaCompetencias: number; // 0 a 100
  notaFinal: number; // 0 a 100
  classificacao: DesempenhoClassificacao;
  
  // Feedback & PDI
  pontosFortes: string;
  oportunidadesMelhoria: string;
  planoAcaoPDI: string;
  comentariosColaborador?: string;
  
  createdAt?: string;
  updatedAt?: string;
}


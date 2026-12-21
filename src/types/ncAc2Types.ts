export type NcAc2Type = 'NC/AC' | 'NC' | 'AC' | 'OM';

export type NcAc2Department = 
  | 'Qualidade'
  | 'Produção'
  | 'Manutenção'
  | 'Logística'
  | 'Compras'
  | 'Comercial / Vendas'
  | 'Engenharia'
  | 'RH'
  | 'TI'
  | 'Financeiro'
  | 'Operações / Armazém';

export type NcAc2Origin = 
  | 'Interno'
  | 'Cliente'
  | 'Fornecedor'
  | 'Auditoria'
  | 'Processo de produção'
  | 'Reclamação'
  | 'Devolução'
  | 'Matéria-prima'
  | 'Insumo'
  | 'Empresa/Parceiro'
  | (string & {});

export type NcAc2Severity = 'Baixa' | 'Média' | 'Alta' | 'Crítica';

export type NcAc2Disposicao = 
  | 'Utilizar como está'
  | 'Retrabalho'
  | 'Rejeitar'
  | 'Retornar ao fornecedor'
  | 'Não aplicável'
  | 'Outro'
  | 'Outros'
  | (string & {});

export type NcAc2WorkflowStage = 
  | 'aberto'
  | 'tratamento_atribuicao'
  | 'investigacao'
  | 'analise_causa'
  | 'plano_5w2h'
  | 'execucao'
  | 'validacao_eficacia'
  | 'encerrada'
  | 'concluido';

export interface NcAc2TeamMember {
  id: string;
  nome: string;
  funcao: string;
  departamento: string;
}

// 1. ISHIKAWA (6Ms) & 5 PORQUÊS (ANÁLISE DE CAUSA RAIZ)
export interface NcAc2CincoPorques {
  causaInvestigada?: string;
  categoriaInvestigada?: 'Método' | 'Máquina' | 'Mão de Obra' | 'Material' | 'Medição' | 'Meio Ambiente' | string;
  p1: string; r1: string;
  p2: string; r2: string;
  p3: string; r3: string;
  p4: string; r4: string;
  p5: string; r5: string;
  causaRaizFinal: string;
  hipoteseRascunho?: string;
  concluidoEm?: string;
  responsavel?: string;
  nivelEncerramento?: number;
  justificativaEncerramentoPrecoce?: string;
  metodoEscolhido?: 3 | 5;
}

export interface NcAc2CausaConfirmadaItem {
  id: string;
  categoria: 'Método' | 'Máquina' | 'Mão de Obra' | 'Material' | 'Medição' | 'Meio Ambiente' | string;
  hipotese?: string;
  confirmada?: boolean;
  descricaoCausa?: string;
  evidenciaComprobatoria?: string;
  evidenciaOuJustificativa?: string;
  confirmadaPor?: string;
  confirmadaEm?: string;
}

export interface NcAc2IshikawaData {
  metodo: string[];
  maquina: string[];
  maoDeObra: string[];
  material: string[];
  medicao: string[];
  meioAmbiente: string[];
  causaRaizConclusiva: string;
  hipoteseRascunho?: string;
  causaRaizConfirmadaEm?: string;
  causaRaizConfirmadaPor?: string;
  categoriaPrincipal?: 'Método' | 'Máquina' | 'Mão de Obra' | 'Material' | 'Medição' | 'Meio Ambiente';
  cincoPorques?: NcAc2CincoPorques;
  causasConfirmadas?: NcAc2CausaConfirmadaItem[];
}

// 2. FMEA
export interface NcAc2FmeaItem {
  id: string;
  processo?: string;
  modoFalha: string;
  efeitoPotencial: string;
  causaPotencial: string;
  controlesExistentes?: string;
  severidade: number; // 1 - 10
  ocorrencia: number; // 1 - 10
  deteccao: number;   // 1 - 10
  rpn: number;        // S * O * D (1 - 1000)
  acaoRecomendada?: string;
  responsavel?: string;
  prazo?: string;
  status?: 'Não Iniciado' | 'Em Andamento' | 'Concluído';
  validadoTecnico?: boolean;
  validadoPor?: string;
  dataValidacao?: string;
  sugestaoOriginal?: boolean;
}

// 3. PLANO DE AÇÃO 5W2H
export type Plano5W2HPriority = 'Baixa' | 'Média' | 'Alta' | 'Crítica';
export type Plano5W2HStatus = 'Não Iniciado' | 'Em Andamento' | 'Concluído' | 'Atrasado' | 'A Fazer';

export interface NcAc2Plano5W2HItem {
  id: string;
  what: string;         // O quê
  why: string;          // Por quê
  where: string;        // Onde
  whenStart: string;    // Início (YYYY-MM-DD)
  whenDeadline: string; // Término / Prazo (YYYY-MM-DD)
  who: string;          // Quem / Responsável
  how: string;          // Como / Descrição da Ação
  howMuch: number;      // Quanto Custa (R$)
  priority: Plano5W2HPriority;
  status: Plano5W2HStatus;
  concluidoEm?: string;
  observacoes?: string;
  origemFmeaId?: string; // Vínculo se gerado a partir do FMEA
  evidenciaConclusao?: string;      // Evidência obrigatória de conclusão
  justificativaConclusao?: string;  // Justificativa quando concluída
  causaOrigemTexto?: string;        // Causa raiz vigente no momento da criação da ação (F05)
  causaOrigemVersao?: number;       // Versão ou timestamp da causa raiz originária (F05)
  dispensaEvidencia?: boolean;      // Quando a dispensa formal da evidência foi concedida (F03)
  justificativaDispensa?: string;   // Justificativa obrigatória para dispensa de evidência (F03)
}

// 4. EVIDÊNCIAS VINCULADAS POR ETAPA
export type NcAc2EtapaEvidencia = 
  | 'abertura' 
  | 'investigacao'
  | 'analise_causa' 
  | 'plano_5w2h' 
  | 'execucao' 
  | 'validacao_eficacia' 
  | 'aprovacao' 
  | 'encerramento';

export interface NcAc2EvidenciaItem {
  id: string;
  etapa: NcAc2EtapaEvidencia;
  acaoId?: string; // Vínculo com a ação 5W2H específica quando aplicável
  autor: string;
  dataHora: string;
  finalidade: string;
  urlOuDescricao: string;
  nomeArquivo?: string;
  tipoArquivo?: string;
  tamanhoBytes?: number;
  descricao?: string;
  thumbnailUrl?: string;
  storagePath?: string;
  dataUrl?: string;
  url?: string;
  miniaturaBase64?: string;
  dataUpload?: string;
  tipoEvidencia?: 'interna' | 'externa';
  formato?: 'imagem' | 'pdf';
}

// 5. APROVAÇÃO FORMAL DA QUALIDADE / GESTÃO
export interface NcAc2AprovacaoData {
  status: 'Pendente' | 'Aprovado' | 'Rejeitado' | 'NaoExigida';
  aprovador?: string;
  dataAprovacao?: string;
  parecer?: string;
}

// RETIFICAÇÃO / ADITIVO AUDITADO PÓS-ENCERRAMENTO
export interface NcAc2RetificacaoItem {
  id: string;
  dataHora: string;
  responsavel: string;
  motivo: string;
  descricaoAlteracao: string;
  campoAfetado?: string;
  valorAnterior?: string;
  valorNovo?: string;
}

// 6. VALIDAÇÃO DE EFICÁCIA
export type NcAc2EficaciaStatus = 'Pendente' | 'Em Análise' | 'Eficaz' | 'Parcialmente Eficaz' | 'Ineficaz';

export interface NcAc2HistoricoParecer {
  data: string;
  responsavel: string;
  status: NcAc2EficaciaStatus;
  parecer?: string;
  evidencias?: string;
  motivoInvalidacao?: string;
}

export interface NcAc2EficaciaProrrogacao {
  data: string;
  usuario: string;
  diasProrrogados: number;
  justificativa: string;
  prazoAnterior?: string;
  novoPrazo?: string;
}

export interface NcAc2EficaciaData {
  status: NcAc2EficaciaStatus;
  dataValidacao?: string;
  responsavel?: string;
  parecer?: string;
  evidencias?: string;
  problemaVoltouOcorrer?: boolean;
  reavaliacaoNecessaria?: boolean;
  motivoReavaliacao?: string;
  historicoPareceres?: NcAc2HistoricoParecer[];
  // Controle de prazo dedicado à Verificação da Eficácia (desatrelado das 48h úteis)
  prazoDiasInicial?: number;
  prazoInicio?: string;
  prazoLimiteAtual?: string;
  diasProrrogadosTotal?: number;
  alertaSupervisao?: boolean;
  prorrogacoes?: NcAc2EficaciaProrrogacao[];
}

export type NcAc2Status = 
  | 'ABERTA'
  | 'EM INVESTIGAÇÃO'
  | 'EM ANÁLISE'
  | 'PLANO DE AÇÃO'
  | 'EM PLANO DE AÇÃO'
  | 'EM EXECUÇÃO'
  | 'AGUARDANDO EFICÁCIA'
  | 'ENCERRADA'
  | 'CANCELADA';

export type NcAc2Nivel = 'SIMPLES' | 'INTERMEDIÁRIA' | 'CRÍTICA';

export interface NcAc2PassagemItem {
  dataHora: string;
  de: string;
  para: string;
  area: string;
  motivo: string;
}

export interface NcAc2HistoricoAlteracaoItem {
  id: string;
  dataHora: string;
  usuario: string;
  campoOuEtapa: string;
  detalhes: string;
}

// REGISTRO MESTRE UNIFICADO NCAC 2
export interface NcAc2Record {
  id: string;
  numRegistro: string; // Ex: NC/AC-2026-001
  titulo?: string;
  tipo: NcAc2Type;
  dataAbertura: string; // YYYY-MM-DD
  emitente: string;
  departamento: NcAc2Department | string;
  origem: NcAc2Origin;
  origemEmpresa?: string;
  empresaOrigem?: string;
  gravidade: NcAc2Severity;
  nivel?: NcAc2Nivel;

  // Seção do Desvio
  descricaoDesvio: string;
  onde?: string;
  localEspecifico?: string;
  quando?: string;
  quantidadeLoteAfetado?: string;
  lote?: string;
  quantidade?: string;
  acaoImediataContencao: string;
  impactoCusto?: string; // Impacto / Custo Potencial (NC) ou Investimento Estimado / Payback Previsto (OM)
  responsavelInicial?: string;
  evidenciasAnexo?: string;
  prazoInicial?: string;

  // Integração com Registro Patrimonial (Máquinas)
  envolveMaquina?: boolean;
  equipamentoId?: string;
  equipamentoTag?: string;
  equipamentoNome?: string;
  tipoFalhaMaquina?: 'Mecânica' | 'Elétrica' | 'Operacional' | 'Outra';
  descricaoFalhaMaquina?: string;

  // Disposição e Equipe
  disposicao?: NcAc2Disposicao;
  disposicaoOutros?: string;
  disposicaoDescricaoOutro?: string;
  disposicaoResponsavel?: string;
  disposicaoData?: string;
  equipeEnvolvida?: NcAc2TeamMember[];

  // Sub-estruturas Integradas
  ishikawa: NcAc2IshikawaData;
  cincoPorques?: NcAc2CincoPorques;
  fmea: NcAc2FmeaItem[];
  planos5W2H: NcAc2Plano5W2HItem[];
  eficacia: NcAc2EficaciaData;
  aprovacao?: NcAc2AprovacaoData;
  aprovacaoFormalStatus?: 'APROVADA' | 'REJEITADA' | 'PENDENTE';
  aprovadoPor?: string;
  parecerFormal?: string;
  dataAprovacaoFormal?: string;
  evidencias?: NcAc2EvidenciaItem[];
  evidenciasInternas?: NcAc2EvidenciaItem[];
  evidenciasExternas?: NcAc2EvidenciaItem[];
  evidencias_internas?: NcAc2EvidenciaItem[];
  evidencias_externas?: NcAc2EvidenciaItem[];

  // Status Oficial e Retrocompatibilidade
  status?: NcAc2Status;
  workflowStage: NcAc2WorkflowStage;
  statusGeral: 'Aberto' | 'Em Andamento' | 'Concluído' | 'Cancelado';

  // Vínculo com Ordem de Serviço (Manutenção)
  osVinculadaId?: string;
  osVinculadaNumero?: string;

  // Condição Complementar de Revisão (Item 15)
  emRevisao?: boolean;
  revisaoResponsavel?: string;
  revisaoData?: string;
  revisaoMotivo?: string;

  // Proteção e Auditoria Pós-Encerramento
  dataEncerramento?: string;
  encerradoPor?: string;
  aditivoEmitido?: boolean;
  retificacoesPosEncerramento?: NcAc2RetificacaoItem[];

  // Novos campos de abertura operacional e encaminhamento
  dataOcorrido?: string;
  setorEmitente?: string;
  setorDestino?: string;
  localOcorrido?: string;
  atividade?: string;
  origemContexto?: string;
  prazoInicio?: string;
  tipoFalha?: string;
  responsavelEtapaAtual?: string;
  prazoEtapaAtual?: string;
  proximaEntrega?: string;

  // Política Explícita de Dispensa de Eficácia e Investigação
  dispensaEficacia?: boolean;
  justificativaDispensaEficacia?: string;
  dispensadoPor?: string;
  dispensadoEm?: string;
  dispensaInvestigacao?: boolean;
  justificativaDispensaInvestigacao?: string;

  // Abrangência (onde mais o problema pode ocorrer)
  abrangenciaAvaliada?: boolean;
  abrangenciaOndeMais?: string;
  abrangenciaAcoesAdicionais?: string;

  // Segregação Segura de Dados de Teste / Auditoria Simulada
  isTestRecord?: boolean;
  isSimulacao?: boolean;

  // Condução, Atribuição e Histórico de Etapas
  responsavelTratamento?: string;
  atribuicaoConfirmada?: boolean;
  motivoTransferenciaRascunho?: string;
  historicoPassagens?: NcAc2PassagemItem[];
  historicoAlteracoes?: NcAc2HistoricoAlteracaoItem[];
  causaRaizFinal?: string;
  causaRaizConfirmada?: boolean;
  causaRaizConfirmadaEm?: string;
  causaRaizConfirmadaPor?: string;

  // SLA de 48 Horas Úteis e Rastreabilidade de Autoria / Destino (NCE Melhorias)
  opened_by_user_id?: string;
  opened_by_name?: string;
  opened_at?: string; // ISO string com data e hora exatas de abertura
  assigned_sector_id?: string;
  assigned_user_id?: string;
  assigned_user_name?: string;
  assigned_at?: string;
  closed_at?: string; // ISO string com data e hora exatas de encerramento
  closed_by_user_id?: string;
  closed_by_name?: string;
  sla_status?: 'DENTRO_DO_PRAZO' | 'PROXIMO_DO_VENCIMENTO' | 'ATRASADO' | 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO';
  sla_tempo_util_minutos?: number;
  sla_atraso_minutos?: number;
  sla_situacao_final?: 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO';
  sla_deadline?: string;
  slaCustomConfig?: NcAc2CustomSlaConfig;

  // Reclassificação de NC para Oportunidade de Melhoria (OM) preservando número e ordem
  tipoRegistro?: 'NC' | 'OM';
  tipoOriginal?: 'NC' | 'OM';
  reclassificadoEm?: string;
  reclassificadoPor?: string;
  motivoReclassificacao?: string;

  // Metadados
  criadoEm: string;
  atualizadoEm?: string;
  criadoPor?: string;
  atualizadoPor?: string;
  updatedBy?: string;
}

// Configuração Personalizada de SLA por Registro (NCE Melhorias)
export interface NcAc2CustomSlaConfig {
  requiredBusinessHours: number; // ex: 24, 48, 72h
  workingDays: number[];         // [1, 2, 3, 4, 5] (1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab, 0=Dom)
  startHour: number;             // ex: 7
  startMinute: number;           // ex: 30
  endHour: number;               // ex: 17
  endMinute: number;             // ex: 30
  ignoreHolidays?: boolean;       // padrão true (feriados pausados)
}

// 6 Abas Oficiais da Melhoria (NC e OM) Reestruturada
export type NcAc2SubTab = 
  | 'visao_geral'
  | 'registros'
  | 'reunioes'
  | 'cadastros'
  | 'cadastro'
  | 'sugestoes'
  | 'log'
  // Retrocompatibilidade interna
  | 'analises'
  | 'plano_5w2h'
  | 'lista_mestre';

// Entidade de Reunião Vinculada a NC ou Oportunidade de Melhoria
export interface NcAc2Reuniao {
  id: string;
  tipoRegistro: 'NC' | 'OM';
  registroId: string;
  registroNumero: string;
  registroTitulo?: string;
  titulo: string;
  data: string; // YYYY-MM-DD
  horario: string; // HH:MM
  local: string;
  pauta: string;
  participantes: string[];
  status: 'Agendada' | 'Em Andamento' | 'Realizada' | 'Cancelada';
  observacoes?: string;
  decisoes?: string;
  pendencias?: string;
  responsaveis?: string;
  proximosPassos?: string;
  criadoEm: string;
  criadoPor: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

// Cadastro de Setores / Departamentos
export interface NcAc2Setor {
  id: string;
  nome: string;
  ativo: boolean;
  descricao?: string;
  locais?: string[];
  localPadrao?: string;
  criadoEm: string;
  atualizadoEm?: string;
}

// Cadastro de Locais Físicos / Operacionais (Item 12.2)
export interface NcAc2Local {
  id: string;
  nome: string;
  descricao?: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

// Cadastro de Origens SGQ (Item 12.3)
export interface NcAc2OrigemItem {
  id: string;
  nome: string;
  descricao?: string;
  tipo: NcAc2Origin;
  requerDetalhe?: boolean;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

// Cadastro de Disposições do Lote / Produto (Item 12.4)
export interface NcAc2DisposicaoItem {
  id: string;
  nome: string;
  descricao?: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

// Cadastro de Tipos de Falha de Máquina (Item 12.5)
export interface NcAc2TipoFalhaItem {
  id: string;
  nome: string;
  descricao?: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

// Sub-visualizações internas
export type NcAc2AnaliseView = '6M' | '5PORQUES' | 'PARETO' | 'FMEA';
export type NcAc2ListaView = 'LISTA' | 'CARDS' | 'KANBAN';

// Sugestões exclusivas da NCAC 2
export interface NcAc2Sugestao {
  id: string;
  sugestao: string;
  ondeSeAplica: string;
  criadoPor: string;
  criadoEm: string;
  data: string;
  hora: string;
  status: 'PENDENTE' | 'APLICADO';
  atualizadoPor?: string;
  atualizadoEm?: string;
}

// Log de Auditoria da NCAC 2
export interface NcAc2Log {
  id: string;
  dataHora: string;
  timestamp: number;
  acao: string;
  evento: string;
  detalhes: string;
  usuario: string;
  registroId?: string;
}

// Notificações Operacionais da NCAC 2
export interface NcAc2NotificacaoItem {
  id: string;
  tipo: 'NOVA_NC' | 'ATRIBUICAO' | 'ACAO_PROXIMA' | 'ACAO_ATRASADA' | 'PLANO_CONCLUIDO' | 'EFICACIA_PENDENTE' | 'ENCERRAMENTO';
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  lida: boolean;
  targetTab?: NcAc2SubTab;
  registroId?: string;
}

export type NcAc2FiltroTipoDado = 'TODOS' | 'OPERACIONAIS' | 'TESTES';

export interface NcAc2FiltrosState {
  searchTerm: string;
  statusFilter: string;
  tipoFilter?: 'TODOS' | 'NC' | 'OM';
  origemFilter: string;
  deptoFilter: string;
  gravidadeFilter: string;
  periodoFilter: string;
  periodoDataInicio?: string;
  periodoDataFim?: string;
  tipoDadoFilter?: NcAc2FiltroTipoDado;
  planoFilter?: 'todos' | 'em_andamento' | 'atrasadas' | 'proximos' | null;
  slaFilter?: string;
  setorEmitenteFilter?: string;
  setorDestinoFilter?: string;
  causaFilter?: string | null;
}

// ---------------------------------------------------------------------------
// CADASTRO OFICIAL DE SETORES HOMOLOGADOS DO CAPRI NEXUS (ITEM 2)
// Compartilhado obrigatoriamente entre Abertura, Atribuição, Filtros e Relatórios
// Proibido utilizar '&' nos textos visíveis (usar 'e')
// ---------------------------------------------------------------------------
export const NCAC2_SETORES_HOMOLOGADOS: readonly string[] = [
  'Produção',
  'Rebenefício',
  'Armazém',
  'Almoxarifado',
  'Manutenção',
  'Classificação e Degustação',
  'Qualidade e SGQ',
  'Segurança do Trabalho',
  'Logística e Expedição',
  'Recepção e Balança',
  'PCP',
  'Administrativo e TI',
  'Compras',
  'Recursos Humanos',
  'Diretoria e Gestão'
];

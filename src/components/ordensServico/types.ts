// src/components/ordensServico/types.ts - Tipagens Oficiais do Módulo de Manutenção TALOS

export type OsMaintenanceType =
  | 'Preventiva'
  | 'Corretiva'
  | 'Preditiva'
  | 'Emergencial'
  | 'Manutenção de Processo'
  | 'Manutenção de Processos'
  | 'Predial'
  | 'Instalação / Melhoria'
  | 'Instalação/Melhoria'
  | (string & {});


export type OsStatus = 
  | 'Pendente' 
  | 'Em Aberto' 
  | 'Em Execução' 
  | 'Concluído' 
  | 'Cancelado'
  | 'ABERTA'
  | 'ATRIBUIDA'
  | 'EM_EXECUCAO'
  | 'AGUARDANDO_MATERIAL'
  | 'CONCLUIDA'
  | 'CANCELADA';

export type OsDepartment =
  | 'Administração'
  | 'Armazém'
  | 'Capricornio (Prédio)'
  | 'Classificação'
  | 'Portaria'
  | 'Recepção Funcionários'
  | string;

export type OsTechnician = 'Gustavo' | 'Terceiro' | 'Wilian' | 'Equipe Interna' | string;

export interface OsMaterialItem {
  id?: string; // Identificador único da linha de requisição
  itemId?: string; // ID do Almoxarifado
  codigo: string;
  descricao: string;
  quantidade: number;
  unidade: string;
  custoUnitario: number;
  valorTotal: number;
  baixadaNoAlmoxarifado?: boolean;
}

export type OsPriority = 'Baixa' | 'Média' | 'Alta' | 'Urgente';

export type OsPeriodicity = 
  | 'Diária' 
  | 'Semanal' 
  | 'Quinzenal' 
  | 'Mensal' 
  | 'Bimestral' 
  | 'Trimestral' 
  | 'Semestral' 
  | 'Anual' 
  | string;

export interface OrdemServico {
  id: string;
  numeroOs: number;
  dataAbertura: string; // YYYY-MM-DD
  solicitante: string;
  solicitanteId?: string;
  solicitanteEmail?: string;
  departamento: OsDepartment;
  
  // Ativo do Inventário Patrimonial
  ativoId?: string;
  ativoTag?: string;
  ativoDescricao?: string;
  equipamento: string;
  equipamentoTag?: string;
  fabricante?: string;
  modelo?: string;
  numeroSerie?: string;
  localizacao?: string;
  sala?: string;

  tipoManutencao: OsMaintenanceType;
  prioridade?: OsPriority;
  descricaoOcorrencia: string;
  status: OsStatus;
  
  // Execução e Fechamento
  acoesRealizadas?: string;
  solucaoAplicada?: string; // Compatibilidade com histórico
  causaRaiz?: string;
  tecnicoResponsavel?: OsTechnician;
  responsavel?: string;
  dataFechamento?: string; // YYYY-MM-DD
  dataInicioAtendimento?: string;
  tempoParadaHoras?: number; // Downtime em horas

  // Custos Detalhados
  custo: number; // R$ Total Consolidado
  custoPecas?: number; // R$ Peças Almoxarifado
  custoMaoDeObra?: number; // R$ Mão de Obra
  custoTerceiros?: number; // R$ Serviços Externos
  custoOutros?: number; // R$ Outros Custos Adicionais
  pecasUtilizadas?: OsMaterialItem[];

  // Metadados e Campos de Abertura Rápida
  numeroOSFormatado?: string;
  titulo?: string;
  nomeEquipamento?: string;
  setor?: string;
  maquinaParada?: boolean;
  descricao?: string;
  abertoPor?: string;
  pecasRequisitadas?: Array<{
    itemId?: string;
    codigo: string;
    descricao: string;
    quantidade: number;
    unidade?: string;
    saldoMomento?: number;
  }>;
  planoPreventivoId?: string;
  is_test?: boolean;
  anexos?: string[];
  fotos?: string[];
  observacoes?: string;
  checklistExecucao?: OsChecklistItem[];
  assinaturaTecnico?: OsAssinaturaDigital;
  assinaturaSupervisor?: OsAssinaturaDigital;
  criadoEm?: string;
  atualizadoEm?: string;
  historicoLogs?: OsLogEntry[];
}

export interface OsChecklistItem {
  id: string;
  descricao: string;
  status: 'CONFORME' | 'NAO_CONFORME' | 'NA' | 'PENDENTE';
  observacao?: string;
  valorMedido?: string;
  unidadeMedida?: string;
}

export interface OsAssinaturaDigital {
  nomeSignatario: string;
  funcao?: 'TECNICO' | 'SUPERVISOR' | 'SOLICITANTE';
  dataHora: string;
  assinaturaBase64: string;
}

export interface OsLogEntry {
  id: string;
  dataHora: string; // ISO ou DD/MM/YYYY às HH:mm
  usuario: string;
  acao: string;
  detalhes?: string;
  tipo?: 'abertura' | 'inicio' | 'status' | 'peca' | 'custo' | 'apontamento' | 'conclusao' | 'cancelamento' | 'geral';
}

export interface PlanoPreventiva {
  id: string;
  titulo: string;
  descricao?: string;
  ativoId?: string;
  ativoTag?: string;
  ativoNome?: string;
  ativoDescricao?: string;
  departamento?: OsDepartment;
  periodicidadeDias?: number;
  periodicidadeLabel?: 'Semanal' | 'Quinzenal' | 'Mensal' | 'Trimestral' | 'Semestral' | 'Anual';
  periodicidade?: OsPeriodicity;
  tempoEstimadoHoras?: number;
  responsavelPadrao?: string;
  checklist: string[];
  responsavel?: string;
  ultimaExecucao?: string;
  proximaExecucao: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

export interface ManutencaoAtivoResumo {
  id: string;
  tag: string;
  descricao: string;
  localizacao: string;
  fabricante?: string;
  modelo?: string;
  statusPatrimonio: string;
  totalOs: number;
  totalCorretivas: number;
  totalPreventivas: number;
  custoTotalAcumulado: number;
  horasDowntimeTotal: number;
  ultimaManutencao?: string;
  ordens: OrdemServico[];
}

export interface OsEquipment {
  id: string;
  tag: string;
  nome: string;
  setor: string;
  departamento: OsDepartment;
  criticidade?: 'Baixa' | 'Média' | 'Alta';
}

export interface OsCollaborator {
  id: string;
  nome: string;
  setor: string;
  departamento: OsDepartment;
}

export interface OsFilterState {
  ano: string;
  dataInicio: string;
  dataFim: string;
  tipo: string;
  departamento: string;
  status: string;
  termoBusca: string;
}

export const OS_DOCUMENT_CODE = 'F_013';
export const OS_DOCUMENT_REV = 'Rev.02 – 31/10/2025';
export const OS_DOCUMENT_TITLE = 'CONTROLE DE ORDENS DE SERVIÇO (O.S)';

export interface PacotePreventiva {
  id: string;
  nome: string;
  descricao?: string;
  setor?: string;
  ativoTags: string[];
  tituloRotina?: string;
  descricaoRotina?: string;
  isCustom?: boolean;
}

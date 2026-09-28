export type NcAcType = 'NC/AC' | 'NC' | 'AC' | 'OM';

export type NcAcDepartment = 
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

export type NcAcOrigin = 'Cliente' | 'Interno' | 'Fornecedor' | 'Auditoria';

export type NcAcAtividadeEncontrada = 
  | 'Inspeção de Recebimento'
  | 'Inspeção de Processo'
  | 'Inspeção Final'
  | 'Depósito de Terceiros'
  | 'Outros';

export type NcAcDisposicao = 
  | 'Utilizar como está'
  | 'Retrabalho'
  | 'Rejeitar'
  | 'Retornar ao fornecedor'
  | 'Não aplicável'
  | 'Outros';

export interface NcAcTeamMember {
  id: string;
  nome: string;
  funcao: string;
  departamento: string;
}

export interface NcAcActionItem {
  id: string;
  descricao: string;
  responsavel: string;
  prazo: string;
  status: 'Pendente' | 'Em Andamento' | 'Concluído';
}

export type NcAcSeverity = 'Baixa' | 'Média' | 'Alta' | 'Crítica';

export type NcAcEfficacyStatus = 'Pendente' | 'Em Análise' | 'Eficaz' | 'Ineficaz' | '—';

export type NcAcDeadlineSituation = 'No Prazo' | 'Em Atraso' | 'Concluído';

export type NcAcKanbanStage = 
  | 'aberto_tratamento'
  | 'analise_causa'
  | 'verificacao_eficacia_1'
  | 'verificacao_eficacia_2'
  | 'concluidas'
  | 'encerradas';

export interface NcAcRecord {
  id: string; // unique internal ID
  numRegistro: string; // e.g. NC/AC-2026-001
  tipo: NcAcType; // NC/AC
  dataAbertura: string; // YYYY-MM-DD (Item 5)
  emitente: string; // (Item 2)
  departamento: string; // (Item 1)
  origem: NcAcOrigin; // (Item 3)
  origemEmpresa?: string; // (Item 4: Nome da Origem / Empresa)
  atividade?: string; // (Item 6)
  atividadeEncontrada?: NcAcAtividadeEncontrada; // (Item 6)
  atividadeEncontradaOutros?: string;

  // Seção 2: Descrição do Desvio (Item 7 e 8)
  descricaoDesvio: string; // O quê
  onde?: string; // Setor / Local
  quando?: string; // Momento / Contexto
  quantidadeLoteAfetado?: string; // Quantidade / Lote Afetado
  acaoImediataContencao: string; // (Item 8: Ação Imediata tomada para conter e evitar uso indevido)

  // Seção 3: Disposição & Equipe (Itens 9 e 10)
  disposicao?: NcAcDisposicao;
  disposicaoOutros?: string;
  disposicaoResponsavel?: string;
  disposicaoData?: string;
  equipeEnvolvida?: NcAcTeamMember[];

  // Seção 4: Investigação, Causa & Ações (Itens 11 a 14)
  determinacaoCausa?: string; // (Item 11: Determinação da Causa)
  causaRaiz?: string; // (Item 12: Causa Raiz)
  acaoProposta?: string; // retrocompatibilidade
  responsavel?: string; // retrocompatibilidade
  prazoAcordado?: string; // retrocompatibilidade
  acoesCorretivas?: NcAcActionItem[]; // (Item 13: Tabela de Ações Corretivas)
  abrangenciaAcao?: string; // (Item 14: Abrangência da Ação / Ação Preventiva)

  // Seção 5: Eficácia & Evidências (Itens 15 e 16)
  eficaciaResponsavel?: string;
  eficaciaNome?: string;
  eficaciaData?: string;
  eficaciaStatus?: 'Pendente' | 'Eficaz' | 'Ineficaz';
  eficaciaParecer?: string;
  linkOneDrive?: string; // (Item 16: Anexos / Link de Evidências)

  // Controle e Prazos
  dataLimiteTratamento?: string; // YYYY-MM-DD
  gravidade: NcAcSeverity;
  eficacia1Data?: string;
  eficacia1Status?: NcAcEfficacyStatus;
  eficacia2Data?: string;
  eficacia2Status?: NcAcEfficacyStatus;
  dataEncerramento?: string;
  situacaoPrazo: NcAcDeadlineSituation;

  // Kanban / Workflow Status
  etapaStatus: NcAcKanbanStage;
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

export type NcAcSubTab = 
  | 'dashboard' 
  | 'formulario' 
  | 'lista_mestre' 
  | 'relatorio' 
  | 'parametros' 
  | 'kanban';

export const NC_AC_DEPARTMENTS: NcAcDepartment[] = [
  'Qualidade',
  'Produção',
  'Manutenção',
  'Logística',
  'Compras',
  'Comercial / Vendas',
  'Engenharia',
  'RH',
  'TI',
  'Financeiro',
];

export const NC_AC_ORIGINS: NcAcOrigin[] = ['Cliente', 'Interno', 'Fornecedor', 'Auditoria'];

export const NC_AC_ATIVIDADES: NcAcAtividadeEncontrada[] = [
  'Inspeção de Recebimento',
  'Inspeção de Processo',
  'Inspeção Final',
  'Depósito de Terceiros',
  'Outros'
];

export const NC_AC_DISPOSICOES: NcAcDisposicao[] = [
  'Utilizar como está',
  'Retrabalho',
  'Rejeitar',
  'Retornar ao fornecedor',
  'Não aplicável',
  'Outros'
];

export const NC_AC_SEVERITIES: NcAcSeverity[] = ['Baixa', 'Média', 'Alta', 'Crítica'];

export const NC_AC_KANBAN_STAGES: {
  id: NcAcKanbanStage;
  label: string;
  title: string;
  subLabel: string;
  color: string;
  colorClass: string;
  headerBg: string;
  borderClass: string;
  badgeBg: string;
}[] = [
  {
    id: 'aberto_tratamento',
    label: 'EM ABERTO / TRATAMENTO',
    title: '01. Abertura e Tratamento',
    subLabel: '01 - Abertura e 02 - Investigação',
    color: 'sky',
    colorClass: 'text-blue-900 dark:text-blue-100',
    headerBg: 'bg-sky-900 dark:bg-sky-950',
    borderClass: 'border-sky-700',
    badgeBg: 'bg-sky-700 text-white',
  },
  {
    id: 'analise_causa',
    label: 'EM ANÁLISE DE CAUSA',
    title: '02. Em Análise de Causa',
    subLabel: '03 - Determinação Causa Raiz',
    color: 'amber',
    colorClass: 'text-amber-900 dark:text-amber-100',
    headerBg: 'bg-amber-600 dark:bg-amber-700',
    borderClass: 'border-amber-500',
    badgeBg: 'bg-amber-700 text-white',
  },
  {
    id: 'verificacao_eficacia_1',
    label: 'VERIFICAÇÃO DE EFICÁCIA 1',
    title: '03. Verificação de Eficácia 1',
    subLabel: '04 - 1ª Validação de Eficácia',
    color: 'orange',
    colorClass: 'text-orange-900 dark:text-orange-100',
    headerBg: 'bg-orange-600 dark:bg-orange-700',
    borderClass: 'border-orange-500',
    badgeBg: 'bg-orange-700 text-white',
  },
  {
    id: 'verificacao_eficacia_2',
    label: 'VERIFICAÇÃO DE EFICÁCIA 2',
    title: '04. Verificação de Eficácia 2',
    subLabel: '05 - 2ª Validação e Monitoramento',
    color: 'blue',
    colorClass: 'text-blue-900 dark:text-blue-100',
    headerBg: 'bg-blue-600 dark:bg-blue-700',
    borderClass: 'border-blue-500',
    badgeBg: 'bg-blue-700 text-white',
  },
  {
    id: 'concluidas',
    label: 'CONCLUÍDAS',
    title: '05. Concluídas e Eficazes',
    subLabel: '06 - Ação Implementada e Eficaz',
    color: 'emerald',
    colorClass: 'text-teal-900 dark:text-teal-100',
    headerBg: 'bg-teal-700 dark:bg-teal-800',
    borderClass: 'border-teal-600',
    badgeBg: 'bg-teal-800 text-white',
  },
  {
    id: 'encerradas',
    label: 'ENCERRADAS',
    title: '06. Encerradas / Arquivadas',
    subLabel: 'Processo Finalizado e Arquivado',
    color: 'purple',
    colorClass: 'text-slate-900 dark:text-slate-100',
    headerBg: 'bg-slate-800 dark:bg-slate-900',
    borderClass: 'border-slate-700',
    badgeBg: 'bg-slate-700 text-white',
  },
];

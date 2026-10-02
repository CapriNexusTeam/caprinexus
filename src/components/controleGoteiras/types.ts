// src/components/controleGoteiras/types.ts
// Tipagens e Estrutura de Dados do Módulo de Controle de Goteiras (Manutenção de Telhados Industriais)

export type GoteiraStatus = 'Concluído' | 'Pendente' | 'Em Andamento';

export type GoteiraPrioridade = 'Baixa' | 'Média' | 'Alta' | 'Urgente';

export interface GoteiraRecord {
  id: string; // Ex: "GOT-001" ou ID sequencial
  localRua: string; // Local ou Rua do galpão (Ex: "Rua 01", "Rua 14", "Moega", "Rebenefício")
  numeroTerca: string; // Nº da Terça do telhado (Ex: "Terça 03", "Terça 12", "04")
  quadradoPosicao: string; // Quadrado ou Posição (Ex: "Q-02", "A-3", "Norte 4")
  status: GoteiraStatus;
  prioridade: GoteiraPrioridade;
  dataVerificacao: string; // Data em que a goteira foi inspecionada (YYYY-MM-DD)
  dataSolicitacao?: string; // Data de abertura/solicitação do reparo (YYYY-MM-DD)
  dataManutencao?: string; // Data efetiva em que foi realizado o reparo (YYYY-MM-DD)
  tecnicos: string[]; // Técnicos responsáveis pela verificação/reparo
  observacoes: string; // Detalhes da avaria, tipo de telha, calha furada, vedação
  origemPlanilha?: boolean; // Se foi importado da planilha original
  criadoEm?: string;
  atualizadoEm?: string;
  criadoPor?: string;
}

export interface GoteiraResumoGeral {
  total: number;
  concluidas: number;
  pendentes: number;
  emAndamento: number;
  percentualConcluido: number;
}

export interface TopLocalGoteirasItem {
  local: string;
  total: number;
  concluidas: number;
  pendentes: number;
  emAndamento: number;
  taxaResolucao: number;
}

export interface LocalComPendenciasItem {
  local: string;
  totalHistorico: number;
  pendencias: number;
  emAndamento: number;
  tercasAfetadas: string[];
  prioridadeMaxima: GoteiraPrioridade;
}

export interface PeriodoManutencaoItem {
  data: string; // Data formatada
  dataRaw: string; // YYYY-MM-DD para ordenação
  total: number;
  concluidas: number;
  pendentes: number;
  emAndamento: number;
  tecnicos: string[];
}

// --- TIPAGENS DO PLUVIÔMETRO & GESTÃO CLIMÁTICA ---

export type IntensidadeChuva = 'FRACA' | 'MODERADA' | 'FORTE' | 'TEMPESTADE';

export interface PluviometroRegistro {
  id: string; // Ex: "PLUV-2026-001" ou ID único
  data: string; // YYYY-MM-DD
  hora?: string; // HH:mm
  volumeMm: number; // Volume de chuva em milímetros (ex: 18.5)
  duracaoHoras?: number; // Duração estimada da chuva em horas
  intensidade: IntensidadeChuva; // Fraca, Moderada, Forte, Tempestade
  observacoes: string; // Detalhes da precipitação, vento, calhas transbordadas
  responsavel: string; // Nome do colaborador que registrou a medição
  unidade?: string; // Unidade física (ex: "Matriz Capricornio")
  goteirasNotadas?: number; // Quantidade de goteiras observadas ativas durante a chuva
  criadoEm: string; // ISO
  atualizadoEm?: string;
  criadoPor?: string;
}

export interface PrevisaoClimaDia {
  data: string; // YYYY-MM-DD
  diaSemana: string; // Ex: "Seg", "Ter", "Qua"
  temperaturaMax: number;
  temperaturaMin: number;
  precipitacaoMm: number; // Chuva prevista em mm
  probabilidadeChuvaPercent: number; // 0 a 100%
  codigoClima: number; // WMO Weather code
  descricaoClima: string; // Ex: "Ensolarado", "Chuva Moderada"
  iconeClima: string; // Identificador para ícone visual
  janelaManutencao: 'IDEAL' | 'ATENCAO' | 'RISCO_CHUVA'; // Recomendação operacional
  alertaMensagem?: string;
  horarioInicioChuva?: string; // Ex: "14:00"
  horarioTerminoChuva?: string; // Ex: "18:00"
  janelaHorariaChuva?: string; // Ex: "14:00 às 18:00" ou "Sem chuva prevista"
}

export interface PrevisaoClimaAtual {
  cidade: string;
  estado?: string;
  latitude: number;
  longitude: number;
  temperaturaAtual: number;
  condicaoAtual: string;
  probabilidadeChuvaHoje: number;
  precipitacaoHojeMm: number;
  ultimaAtualizacao: string;
  dias: PrevisaoClimaDia[];
  diasMes?: PrevisaoClimaDia[];
  mesAno?: string;
  provider?: 'windy' | 'meteoblue';
  providerNome?: string;
}

export interface CruzamentoChuvaGoteiraItem {
  data: string; // YYYY-MM-DD
  dataFmt: string; // DD/MM/YYYY
  chuvaMm: number; // Volume pluviométrico medido no dia
  intensidadeChuva?: IntensidadeChuva;
  goteirasReportadas: number; // Novas goteiras registradas no dia
  goteirasPendentesNoDia: number; // Total de goteiras que estavam pendentes naquele dia
  goteirasReparadasNoDia: number; // Quantas foram concluídas no dia
  impactoTelhado: 'NENHUM' | 'LEVE' | 'MODERADO' | 'CRITICO';
}

// --- TIPAGENS DE AUDITORIA E LOGS DO MÓDULO DE GOTEIRAS & PLUVIOMETRIA ---

export type GoteiraLogAcao = 
  | 'CRIACAO' 
  | 'EDICAO' 
  | 'STATUS' 
  | 'EXCLUSAO' 
  | 'IMPORTACAO' 
  | 'EXPORTACAO' 
  | 'PLUVIOMETRO'
  | 'SEGURANCA'
  | 'SUGESTAO';

export interface GoteiraLog {
  id: string;
  dataHora: string;
  usuario: string;
  acao: GoteiraLogAcao;
  titulo: string;
  detalhes?: string;
}

// --- TIPAGENS DA ABA DE SUGESTÕES DO MÓDULO ---

export type SugestaoStatus = 'PENDENTE' | 'APLICADO';

export interface GoteiraSugestao {
  id: string;
  sugestao: string; // Texto livre da sugestão
  ondeSeAplica: string; // Ex: "Aba Registro", "Painel de Pluviometria"
  status: SugestaoStatus; // PENDENTE ou APLICADO
  criadoPor: string;
  data: string; // DD/MM/YYYY
  hora: string; // HH:mm
  dataHoraIso: string; // ISO 8601 para ordenação
  atualizadoEm?: string;
  atualizadoPor?: string;
}

// --- TIPAGENS DE NOTIFICAÇÕES DO MÓDULO ---

export type NotificacaoFrequencia = 'Nunca' | 'Periodica' | 'Instantanea';

export interface GoteiraNotificacaoItem {
  id: string;
  tipo: 'SUGESTAO' | 'GOTEIRA' | 'CHUVA' | 'EVENTO';
  titulo: string;
  detalhes: string;
  subdetalhes?: string;
  dataHora: string;
  timestamp: number;
  targetTab: 'painel_analise' | 'registro_goteiras' | 'sugestoes' | 'logs';
  lida?: boolean;
  lidaPor?: string[];
  criadoEm?: string;
}


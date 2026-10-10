// src/components/common/moduleExtras/types.ts
// Tipos padronizados para abas de Sugestões e Logs dos módulos do sistema CAPRI_NEXUS

export type SugestaoStatus = 'PENDENTE' | 'APLICADO';

export interface ModuloSugestao {
  id: string;
  sugestao: string;
  ondeSeAplica: string;
  status: SugestaoStatus;
  criadoPor: string;
  data: string; // DD/MM/AAAA
  hora: string; // HH:mm
  dataHoraIso: string;
  atualizadoEm?: string;
  atualizadoPor?: string;
}

export type ModuloLogAcao = 
  | 'CRIACAO' 
  | 'EDICAO' 
  | 'STATUS' 
  | 'EXCLUSAO' 
  | 'SUGESTAO' 
  | 'LIMPEZA' 
  | 'EXPORTACAO' 
  | 'CALCULO' 
  | 'CHECKLIST' 
  | 'OUTROS';

export interface ModuloLog {
  id: string;
  dataHora: string;
  usuario: string;
  acao: ModuloLogAcao;
  titulo: string;
  detalhes?: string;
}

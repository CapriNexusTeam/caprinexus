// src/components/produtividadeOperacional/types.ts
// Tipos para o Módulo de Produtividade Operacional • Setores do Armazém

export type SetorProdutividade = 'recebimento' | 'rebeneficio' | 'expedicao' | 'embalagem';

export interface SetorConfig {
  id: SetorProdutividade;
  nome: string;
  subtitulo: string;
  tagline: string;
  themeColor: string;
  corBorda: string;
  corBg: string;
  corTexto: string;
}

export interface RegistroProdutividadeBase {
  id: string;
  setor: SetorProdutividade;
  data: string; // YYYY-MM-DD
  turno?: '1º Turno' | '2º Turno' | 'Geral';
  volumeProduzido?: number;
  unidadeMedida?: 'sacas' | 'kg' | 'ton' | 'paletes' | 'big_bags';
  metaVolume?: number;
  tempoOperacaoHoras?: number;
  observacoes?: string;
  criadoEm?: string;
  criadoPor?: string;
  atualizadoEm?: string;
}

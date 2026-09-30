// src/components/logisticaBalanca/types.ts
// Tipos para o Módulo de Operações Balança • Controle de Lotes e Pesagens

export interface ControleLoteRecord {
  id: string;
  data: string; // Data do lançamento (YYYY-MM-DD)
  qtdSacasNfe: number; // Quantidade faturada na nota (NF-e)
  contrato: string; // Número do contrato
  lote: string; // Identificador do lote
  guia: string; // Número da guia de transporte
  pesoOrigemKg: number; // Peso declarado na origem (kg)
  pesoBalancaoKg: number; // Peso aferido no balanção rodoviário (kg)
  pesoArmazemKg: number; // Peso aferido internamente no armazém (kg)
  
  // Metadados
  criadoPor?: string;
  criadoEm?: string;
  atualizadoEm?: string;
  observacoes?: string;
}

export interface CalculosLote {
  pesoSacaBalancao: number; // Peso Balanção / Qtd Sacas NF-e
  qtdSacasFisico: number; // Peso Armazém / 60
  pesoSacaFisico: number; // Peso Armazém / Qtd Sacas NF-e
  diferencaBalancaoOrigem: number; // Peso Balanção - Peso Origem
  diferencaArmazemBalancao: number; // Peso Armazém - Peso Balanção
  diferencaArmazemOrigem: number; // Peso Armazém - Peso Origem
}

export interface ResumoLotesTotais {
  totalSacasNfe: number;
  totalSacasFisico: number;
  totalPesoOrigem: number;
  totalPesoBalancao: number;
  totalPesoArmazem: number;
  diferencaArmazemOrigem: number;
  diferencaArmazemBalancao: number;
  diferencaBalancaoOrigem: number;
}

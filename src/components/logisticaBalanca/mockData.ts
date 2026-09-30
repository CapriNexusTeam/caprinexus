// src/components/logisticaBalanca/mockData.ts
// Dados iniciais e utilitários de cálculo para o Controle de Lotes

import { ControleLoteRecord, CalculosLote, ResumoLotesTotais } from './types';

/**
 * Realiza os cálculos automáticos homologados para um lote:
 * - Peso saca recebida (Balanção): Peso Balanção / Qtd Sacas NF-e
 * - Qtd Sacas recebidas (Físico): Peso Armazém / 60
 * - Peso saca recebida (Físico): Peso Armazém / Qtd Sacas NF-e
 * - Diferença Balanção x Origem: Peso Balanção - Peso Origem
 * - Diferença Armazém x Balanção: Peso Armazém - Peso Balanção
 * - Diferença Armazém x Origem: Peso Armazém - Peso Origem
 */
export const calcularMetricasLote = (rec: Partial<ControleLoteRecord>): CalculosLote => {
  const qtdSacasNfe = Number(rec.qtdSacasNfe) || 0;
  const pesoOrigemKg = Number(rec.pesoOrigemKg) || 0;
  const pesoBalancaoKg = Number(rec.pesoBalancaoKg) || 0;
  const pesoArmazemKg = Number(rec.pesoArmazemKg) || 0;

  const pesoSacaBalancao = qtdSacasNfe > 0 ? pesoBalancaoKg / qtdSacasNfe : 0;
  const qtdSacasFisico = pesoArmazemKg > 0 ? pesoArmazemKg / 60 : 0;
  const pesoSacaFisico = qtdSacasNfe > 0 ? pesoArmazemKg / qtdSacasNfe : 0;
  const diferencaBalancaoOrigem = pesoBalancaoKg - pesoOrigemKg;
  const diferencaArmazemBalancao = pesoArmazemKg - pesoBalancaoKg;
  const diferencaArmazemOrigem = pesoArmazemKg - pesoOrigemKg;

  return {
    pesoSacaBalancao: Math.round(pesoSacaBalancao * 100) / 100,
    qtdSacasFisico: Math.round(qtdSacasFisico * 100) / 100,
    pesoSacaFisico: Math.round(pesoSacaFisico * 100) / 100,
    diferencaBalancaoOrigem: Math.round(diferencaBalancaoOrigem * 100) / 100,
    diferencaArmazemBalancao: Math.round(diferencaArmazemBalancao * 100) / 100,
    diferencaArmazemOrigem: Math.round(diferencaArmazemOrigem * 100) / 100
  };
};

/**
 * Calcula o somatório dinâmico para os cards de métricas filtradas
 */
export const calcularTotaisLotes = (records: ControleLoteRecord[]): ResumoLotesTotais => {
  let totalSacasNfe = 0;
  let totalSacasFisico = 0;
  let totalPesoOrigem = 0;
  let totalPesoBalancao = 0;
  let totalPesoArmazem = 0;

  records.forEach(rec => {
    totalSacasNfe += Number(rec.qtdSacasNfe) || 0;
    totalPesoOrigem += Number(rec.pesoOrigemKg) || 0;
    totalPesoBalancao += Number(rec.pesoBalancaoKg) || 0;
    totalPesoArmazem += Number(rec.pesoArmazemKg) || 0;
    totalSacasFisico += (Number(rec.pesoArmazemKg) || 0) / 60;
  });

  return {
    totalSacasNfe: Math.round(totalSacasNfe),
    totalSacasFisico: Math.round(totalSacasFisico * 10) / 10,
    totalPesoOrigem: Math.round(totalPesoOrigem),
    totalPesoBalancao: Math.round(totalPesoBalancao),
    totalPesoArmazem: Math.round(totalPesoArmazem),
    diferencaArmazemOrigem: Math.round(totalPesoArmazem - totalPesoOrigem),
    diferencaArmazemBalancao: Math.round(totalPesoArmazem - totalPesoBalancao),
    diferencaBalancaoOrigem: Math.round(totalPesoBalancao - totalPesoOrigem)
  };
};

export const MOCK_CONTROLE_LOTES: ControleLoteRecord[] = [
  {
    id: 'lote-001',
    data: '2026-09-28',
    qtdSacasNfe: 500,
    contrato: 'CT-2026-8841',
    lote: 'LT-CAF-01',
    guia: 'G-77210',
    pesoOrigemKg: 30120,
    pesoBalancaoKg: 30080,
    pesoArmazemKg: 30020,
    criadoPor: 'Operador Balança',
    criadoEm: '2026-09-28T09:15:00.000Z'
  },
  {
    id: 'lote-002',
    data: '2026-09-28',
    qtdSacasNfe: 480,
    contrato: 'CT-2026-8842',
    lote: 'LT-CAF-02',
    guia: 'G-77211',
    pesoOrigemKg: 28950,
    pesoBalancaoKg: 28910,
    pesoArmazemKg: 28860,
    criadoPor: 'Operador Balança',
    criadoEm: '2026-09-28T11:40:00.000Z'
  },
  {
    id: 'lote-003',
    data: '2026-09-29',
    qtdSacasNfe: 520,
    contrato: 'CT-2026-8850',
    lote: 'LT-CAF-03',
    guia: 'G-77230',
    pesoOrigemKg: 31400,
    pesoBalancaoKg: 31380,
    pesoArmazemKg: 31340,
    criadoPor: 'Operador Balança',
    criadoEm: '2026-09-29T08:20:00.000Z'
  },
  {
    id: 'lote-004',
    data: '2026-09-29',
    qtdSacasNfe: 450,
    contrato: 'CT-2026-8855',
    lote: 'LT-CAF-04',
    guia: 'G-77245',
    pesoOrigemKg: 27100,
    pesoBalancaoKg: 27080,
    pesoArmazemKg: 27050,
    criadoPor: 'Operador Balança',
    criadoEm: '2026-09-29T14:10:00.000Z'
  },
  {
    id: 'lote-005',
    data: '2026-09-30',
    qtdSacasNfe: 600,
    contrato: 'CT-2026-8860',
    lote: 'LT-CAF-05',
    guia: 'G-77280',
    pesoOrigemKg: 36200,
    pesoBalancaoKg: 36150,
    pesoArmazemKg: 36110,
    criadoPor: 'Operador Balança',
    criadoEm: '2026-09-30T10:05:00.000Z'
  }
];

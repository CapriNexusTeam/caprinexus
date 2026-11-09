import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculatePareto, ParetoDimension, extractDimensionValue } from '../src/services/paretoService';
import { NcAc2Record } from '../src/types/ncAc2Types';

// Mock fiel aos 4 registros reais existentes no Cloud Firestore (nc_ac2_records)
const realFirestoreRecords: Partial<NcAc2Record>[] = [
  {
    id: 'ncac2-1793740094742',
    numRegistro: 'NC/AC-01/2026',
    tipo: 'NC',
    status: 'ENCERRADA',
    origem: 'Empresa/Parceiro',
    origemEmpresa: 'Belo Horiizonte',
    departamento: 'Logística e Expedição',
    causaRaizConfirmada: true,
    causaRaizFinal: 'Falta de procedimento de checagem de Bags em uso!',
    cincoPorques: {
      causaRaizFinal: 'Falta de procedimento de checagem de Bags em uso!'
    } as any
  },
  {
    id: 'ncac2-1793831712992',
    numRegistro: 'NC/AC-02/2026',
    tipo: 'NC',
    status: 'ABERTA',
    origem: 'Interno',
    departamento: 'PCP / Classificação',
    causaRaizConfirmada: false
  },
  {
    id: 'ncac2-1793832720567',
    numRegistro: 'NC/AC-03/2026',
    tipo: 'NC',
    status: 'ABERTA',
    origem: 'Interno',
    departamento: 'PCP / Classificação',
    causaRaizConfirmada: false
  },
  {
    id: 'ncac2-1793964822872',
    numRegistro: 'NC/AC-04/2026',
    tipo: 'NC',
    status: 'ABERTA',
    origem: 'Interno',
    departamento: 'Rebenefício',
    causaRaizConfirmada: false
  }
];

describe('Auditoria Técnica e Regressão de Pareto — NCE Melhorias', () => {
  it('1. Deve validar a dimensão ORIGEM com a base real (3 Interno e 1 Empresa/Parceiro)', () => {
    const result = calculatePareto(realFirestoreRecords as NcAc2Record[], 'origem');

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 2);

    // 1º: Interno (3 ocorrências, 75%, Acumulado 75%, VITAL)
    const gInterno = result.groups[0];
    assert.equal(gInterno.label, 'Interno');
    assert.equal(gInterno.count, 3);
    assert.equal(gInterno.percentage, 75);
    assert.equal(gInterno.cumulativePercentage, 75);
    assert.equal(gInterno.isVital, true, 'Interno com 75% deve ser classificado como VITAL');

    // 2º: Empresa/Parceiro (1 ocorrência, 25%, Acumulado 100%, NÃO VITAL)
    const gEmpresa = result.groups[1];
    assert.equal(gEmpresa.label, 'Empresa/Parceiro');
    assert.equal(gEmpresa.count, 1);
    assert.equal(gEmpresa.percentage, 25);
    assert.equal(gEmpresa.cumulativePercentage, 100);
    assert.equal(
      gEmpresa.isVital,
      false,
      'Empresa/Parceiro NÃO pode ser VITAL pois completa os 100% da cauda trivial'
    );

    assert.equal(result.vitalCount, 3);
    assert.equal(result.vitalPercentage, 75);
    assert.equal(result.vitalSummaryText, '75% das ocorrências concentradas nos fatores vitais');
  });

  it('2. Deve validar a dimensão CAUSA RAIZ sem descartar registros sem causa apurada', () => {
    const result = calculatePareto(realFirestoreRecords as NcAc2Record[], 'causa_raiz');

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 2);

    // 3 registros ainda sem causa raiz apurada
    const gNaoDefinida = result.groups.find(g => g.label === 'Causa raiz não definida');
    assert.ok(gNaoDefinida);
    assert.equal(gNaoDefinida.count, 3);
    assert.equal(gNaoDefinida.percentage, 75);
    assert.equal(gNaoDefinida.isVital, true);

    // 1 registro com causa raiz homologada
    const gHomologada = result.groups.find(
      g => g.label === 'Falta de procedimento de checagem de Bags em uso!'
    );
    assert.ok(gHomologada);
    assert.equal(gHomologada.count, 1);
    assert.equal(gHomologada.percentage, 25);
    assert.equal(gHomologada.isVital, false);
  });

  it('3. Deve validar a dimensão SETOR (Local do Fato) mantendo os 4 registros reais', () => {
    const result = calculatePareto(realFirestoreRecords as NcAc2Record[], 'setor');

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 3);

    // 1º PCP / Classificação: 2 (50%) -> VITAL
    assert.equal(result.groups[0].label, 'PCP / Classificação');
    assert.equal(result.groups[0].count, 2);
    assert.equal(result.groups[0].percentage, 50);
    assert.equal(result.groups[0].cumulativePercentage, 50);
    assert.equal(result.groups[0].isVital, true);

    // 2º Logística e Expedição: 1 (25%) -> acumulado 75% -> VITAL
    assert.equal(result.groups[1].label, 'Logística e Expedição');
    assert.equal(result.groups[1].count, 1);
    assert.equal(result.groups[1].percentage, 25);
    assert.equal(result.groups[1].cumulativePercentage, 75);
    assert.equal(result.groups[1].isVital, true);

    // 3º Rebenefício: 1 (25%) -> acumulado 100% -> NÃO VITAL
    assert.equal(result.groups[2].label, 'Rebenefício');
    assert.equal(result.groups[2].count, 1);
    assert.equal(result.groups[2].percentage, 25);
    assert.equal(result.groups[2].cumulativePercentage, 100);
    assert.equal(result.groups[2].isVital, false);

    assert.equal(result.vitalCount, 3);
    assert.equal(result.vitalPercentage, 75);
  });

  it('4. Deve validar a dimensão EQUIPAMENTO tratando ausência como "Sem equipamento vinculado"', () => {
    const result = calculatePareto(realFirestoreRecords as NcAc2Record[], 'equipamento');

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 1);
    assert.equal(result.groups[0].label, 'Sem equipamento vinculado');
    assert.equal(result.groups[0].count, 4);
    assert.equal(result.groups[0].percentage, 100);
    assert.equal(result.groups[0].cumulativePercentage, 100);
    assert.equal(result.groups[0].isVital, true);
  });

  it('5. Deve validar a dimensão TIPO agrupando Não Conformidade (NC)', () => {
    const result = calculatePareto(realFirestoreRecords as NcAc2Record[], 'tipo');

    assert.equal(result.hasSufficientData, true);
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 1);
    assert.equal(result.groups[0].label, 'Não Conformidade (NC)');
    assert.equal(result.groups[0].count, 4);
    assert.equal(result.groups[0].percentage, 100);
    assert.equal(result.groups[0].cumulativePercentage, 100);
    assert.equal(result.groups[0].isVital, true);
  });

  it('6. Deve simular a alteração legítima de Origem (Item 32: 3/1 para 2/2)', () => {
    const updatedRecords = realFirestoreRecords.map((r, i) => {
      if (i === 1) {
        return { ...r, origem: 'Empresa/Parceiro' as any };
      }
      return r;
    });

    const result = calculatePareto(updatedRecords as NcAc2Record[], 'origem');
    assert.equal(result.totalRecords, 4);
    assert.equal(result.groups.length, 2);

    // Agora temos 2 Empresa/Parceiro e 2 Interno (50% e 50%)
    assert.equal(result.groups[0].count, 2);
    assert.equal(result.groups[0].percentage, 50);
    assert.equal(result.groups[1].count, 2);
    assert.equal(result.groups[1].percentage, 50);
    assert.equal(result.groups[1].cumulativePercentage, 100);
  });

  it('7. Deve tratar dataset vazio graciosamente', () => {
    const result = calculatePareto([], 'origem');
    assert.equal(result.hasSufficientData, false);
    assert.equal(result.totalRecords, 0);
    assert.equal(result.groups.length, 0);
    assert.ok(result.emptyStateMessage);
  });

  it('8. Deve validar regra de 4 categorias (50%, 25%, 15%, 10% - Item 16)', () => {
    const mockMultiRecords: Partial<NcAc2Record>[] = [
      ...Array(10).fill({ origem: 'CatA' }),
      ...Array(5).fill({ origem: 'CatB' }),
      ...Array(3).fill({ origem: 'CatC' }),
      ...Array(2).fill({ origem: 'CatD' })
    ];

    const result = calculatePareto(mockMultiRecords as NcAc2Record[], 'origem');
    assert.equal(result.totalRecords, 20);
    assert.equal(result.groups.length, 4);

    // CatA: 10/20 = 50%, cum = 50% -> VITAL
    assert.equal(result.groups[0].label, 'CatA');
    assert.equal(result.groups[0].isVital, true);

    // CatB: 5/20 = 25%, cum = 75% -> VITAL
    assert.equal(result.groups[1].label, 'CatB');
    assert.equal(result.groups[1].isVital, true);

    // CatC: 3/20 = 15%, cum = 90% (cruza 80% e cum < 100%) -> VITAL
    assert.equal(result.groups[2].label, 'CatC');
    assert.equal(result.groups[2].isVital, true);

    // CatD: 2/20 = 10%, cum = 100% -> NÃO VITAL (trivial many)
    assert.equal(result.groups[3].label, 'CatD');
    assert.equal(result.groups[3].isVital, false);
  });
});


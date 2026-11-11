/**
 * SERVIÇO CENTRALIZADO DE ANÁLISE DE PARETO — NCE MELHORIAS
 * 
 * Regra dos 80/20 com dados 100% reais extraídos da base oficial (Firestore nc_ac2_records).
 * Suporta agrupamento determinístico pelas 5 dimensões oficiais:
 * - Causa Raiz
 * - Tipo (NC / OM)
 * - Setor (Local do Ocorrido)
 * - Equipamento (Registro Patrimonial / Máquina)
 * - Origem (ISO 9001)
 * 
 * Classificação Vital Determinística:
 * As categorias são ordenadas por frequência decrescente.
 * Uma categoria é VITAL se acumulado <= 80%.
 * Se uma categoria ultrapassar 80%:
 * - É marcada como VITAL apenas se não representar 100% de todo o conjunto de múltiplas categorias,
 *   garantindo a separação entre os fatores vitais e a cauda trivial (80/20 real).
 * - Se houver apenas 1 categoria no total, ela representa 100% dos dados e é marcada como VITAL.
 */

import { NcAc2Record } from '../types/ncAc2Types';
import { isCausaRaizConfirmada } from './ncAc2Data';

export type ParetoDimension = 'causa_raiz' | 'tipo' | 'setor' | 'equipamento' | 'origem';

export interface ParetoGroup {
  id: string;
  label: string;
  count: number;
  percentage: number;
  cumulativePercentage: number;
  isVital: boolean;
}

export interface ParetoCalculationResult {
  hasSufficientData: boolean;
  totalRecords: number;
  dimension: ParetoDimension;
  groups: ParetoGroup[];
  vitalCount: number;
  vitalPercentage: number;
  vitalSummaryText: string;
  emptyStateMessage?: string;
}

/**
 * Extrai o valor da dimensão para um registro de NCE de forma segura e padronizada.
 * Não descarta registros nulos/vazios; em vez disso, atribui rótulos canônicos de rastreabilidade.
 */
export function extractDimensionValue(record: NcAc2Record, dimension: ParetoDimension): string {
  switch (dimension) {
    case 'causa_raiz': {
      const registeredCause = (
        record.causaRaizFinal?.trim() ||
        record.cincoPorques?.causaRaizFinal?.trim() ||
        record.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
        record.ishikawa?.causaRaizConclusiva?.trim() ||
        record.cincoPorques?.causaInvestigada?.trim() ||
        record.cincoPorques?.hipoteseRascunho?.trim()
      );
      if (registeredCause) return registeredCause;

      // Se houver causas investigadas nas categorias 6M do Ishikawa
      if (record.ishikawa) {
        const ish = record.ishikawa;
        const primeira6m = (
          ish.metodo?.[0] ||
          ish.maquina?.[0] ||
          ish.material?.[0] ||
          ish.maoDeObra?.[0] ||
          ish.medicao?.[0] ||
          ish.meioAmbiente?.[0]
        )?.trim();
        if (primeira6m) return primeira6m;
      }

      return 'Causa raiz não definida';
    }

    case 'tipo': {
      if (record.tipo === 'OM') {
        return 'Oportunidade de Melhoria (OM)';
      }
      return 'Não Conformidade (NC)';
    }

    case 'setor': {
      const setor = (
        record.departamento?.trim() ||
        record.setorDestino?.trim() ||
        record.setorEmitente?.trim()
      );
      return setor || 'Sem setor definido';
    }

    case 'equipamento': {
      const equipamento = (
        record.equipamentoNome?.trim() ||
        record.equipamentoTag?.trim() ||
        record.equipamentoId?.trim()
      );
      return equipamento || 'Sem equipamento vinculado';
    }

    case 'origem': {
      const origem = record.origem?.trim();
      return origem || 'Sem origem definida';
    }

    default:
      return 'Não identificado';
  }
}

/**
 * Executa o cálculo determinístico de Pareto sobre o conjunto de registros fornecido.
 */
export function calculatePareto(
  records: NcAc2Record[],
  dimension: ParetoDimension
): ParetoCalculationResult {
  if (!records || records.length === 0) {
    return {
      hasSufficientData: false,
      totalRecords: 0,
      dimension,
      groups: [],
      vitalCount: 0,
      vitalPercentage: 0,
      vitalSummaryText: 'Nenhuma ocorrência registrada para este período.',
      emptyStateMessage: 'Não há ocorrências suficientes para análise neste período.'
    };
  }

  const totalRecords = records.length;
  const countMap = new Map<string, number>();

  // 1. Agrupamento sobre a mesma base unificada de registros
  records.forEach(r => {
    const chave = extractDimensionValue(r, dimension);
    countMap.set(chave, (countMap.get(chave) || 0) + 1);
  });

  const entries = Array.from(countMap.entries());

  // 2. Ordenação estrita: Maior Frequência -> Menor Frequência (com desempate alfabético estável)
  entries.sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  const totalCategories = entries.length;
  let accumulatedCount = 0;
  let prevCumulative = 0;

  // 3. Cálculo de percentuais, acumulados e fatores vitais
  const groups: ParetoGroup[] = entries.map(([label, count], index) => {
    accumulatedCount += count;
    const percentage = Math.round((count / totalRecords) * 100);
    // Para a última categoria ou soma total, cravar 100% para evitar artefatos de arredondamento
    const isLast = index === totalCategories - 1;
    const cumulativePercentage = isLast
      ? 100
      : Math.min(100, Math.round((accumulatedCount / totalRecords) * 100));

    // Regra determinística de Fatores Vitais (80/20 Real):
    let isVital = false;
    if (totalCategories === 1) {
      // Categoria única absorve 100% das ocorrências
      isVital = true;
    } else {
      if (cumulativePercentage <= 80) {
        // Enquadramento dentro da faixa primária de 80%
        isVital = true;
      } else if (prevCumulative < 80) {
        // Categoria que cruza a linha de 80%:
        // É vital se NÃO for a última categoria completando 100% da cauda com categorias anteriores já existentes
        if (cumulativePercentage < 100) {
          isVital = true;
        } else {
          // Se fecha 100% e index > 0, os anteriores já representam o núcleo vital da amostra
          isVital = false;
        }
      } else {
        isVital = false;
      }
    }

    prevCumulative = cumulativePercentage;

    return {
      id: `${dimension}-${index}-${label}`,
      label,
      count,
      percentage,
      cumulativePercentage,
      isVital
    };
  });

  // Totais dos fatores vitais
  const vitalGroups = groups.filter(g => g.isVital);
  const vitalCount = vitalGroups.reduce((acc, g) => acc + g.count, 0);
  const vitalPercentage = totalRecords > 0 ? Math.round((vitalCount / totalRecords) * 100) : 0;

  const vitalSummaryText = vitalPercentage > 0
    ? `${vitalPercentage}% das ocorrências concentradas nos fatores vitais`
    : 'Nenhum fator vital identificado';

  return {
    hasSufficientData: true,
    totalRecords,
    dimension,
    groups,
    vitalCount,
    vitalPercentage,
    vitalSummaryText
  };
}


// src/components/warehouse/utils/glpIntegrationUtils.ts
// Utilitários oficiais de cálculo para integração do Registro Operacional com GLP, Empilhadeiras e Equipe

import { ProductionEntry, EquipeDisponivelDia } from '../../../types';
import { GlpExchangeRecord, EquipmentInfo } from '../../glp/types';
import { DEFAULT_EQUIPMENTS, STANDARD_BOTIJAO_COST } from '../../glp/mockData';
import { AssetRecord } from '../../inventarioPatrimonial/types';

export type GlpEquipmentInfo = EquipmentInfo;
export type EmpilhadeiraItem = EmpilhadeiraDisponivel;
export { DEFAULT_EQUIPMENTS };
export type { EquipeDisponivelDia };

// Custo de referência horária de GLP (quando não houver dados de horímetro suficientes no período)
// Um botijão P20 custa em média R$ 180,00 e dura ~9.5 a 10 horas de empilhadeira em operação (~R$ 18,95/hora)
export const CUSTO_HORA_GLP_REFERENCIA = 18.95;

/**
 * Converte string de tempo "HH:MM" para número de horas decimais.
 * Ex: "02:30" -> 2.5 horas
 */
export function timeStringToHours(timeStr?: string): number {
  if (!timeStr || typeof timeStr !== 'string') return 0;
  const parts = timeStr.trim().split(':');
  if (parts.length < 2) {
    const n = parseFloat(timeStr);
    return isNaN(n) ? 0 : n;
  }
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h + m / 60;
}

/**
 * Converte horas decimais para string formatada "HH:MM"
 */
export function hoursToTimeString(hours: number): string {
  if (isNaN(hours) || hours <= 0) return '00:00';
  const totalMinutes = Math.round(hours * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Calcula Horas-Homem (H.H) de uma atividade operacional.
 * REGRA OFICIAL: horasProducao representa a duração da atividade.
 * numColab representa a quantidade de pessoas envolvidas.
 * Horas-Homem (H.H) = Duração (horas decimais) * numColab.
 */
export function calcularHorasHomemAtividade(entry: ProductionEntry): number {
  const duracao = timeStringToHours(entry.horasProducao);
  const colab = entry.numColab || 0;
  return duracao * colab;
}

/**
 * Calcula a Produtividade de uma atividade em Sacas por Hora-Homem (Sacas / H.H).
 */
export function calcularProdutividadeSacasPorHh(entry: ProductionEntry): number {
  const hh = calcularHorasHomemAtividade(entry);
  if (hh <= 0) return 0;
  const sacas = entry.qtddSacas || 0;
  return Number((sacas / hh).toFixed(2));
}

/**
 * Estrutura unificada de Empilhadeira para seleção nos apontamentos operacionais.
 * Unifica fontes: Registro Patrimonial (oficial) + Módulo de GLP.
 */
export interface EmpilhadeiraDisponivel {
  id: string;
  tag: string;
  nome: string;
  fonte: 'patrimonio' | 'glp';
  tipoCombustao?: string;
  capacidade?: string;
}

/**
 * Obtém a lista consolidada de empilhadeiras sem duplicidade de cadastros.
 * Busca em:
 * 1. Ativos do Inventário Patrimonial (categoria 'EMPILHADEIRA_VEICULO' ou que contenham 'EMP' / 'EMPILHADEIRA')
 * 2. Equipamentos homologados do GLP
 */
export function getEmpilhadeirasConsolidadas(
  patrimonioAssets: AssetRecord[] = [],
  glpEquipments: EquipmentInfo[] = DEFAULT_EQUIPMENTS
): EmpilhadeiraDisponivel[] {
  const map = new Map<string, EmpilhadeiraDisponivel>();

  // 1. Registros do Patrimônio (fonte prioritária)
  patrimonioAssets.forEach(asset => {
    const cat = asset.category?.toUpperCase() || '';
    const desc = asset.description?.toUpperCase() || '';
    const tag = asset.tag?.toUpperCase() || '';

    const isEmpilhadeira =
      cat === 'EMPILHADEIRA_VEICULO' ||
      desc.includes('EMPILHADEIRA') ||
      tag.startsWith('EMP') ||
      tag.startsWith('EMPILHADEIRA');

    if (isEmpilhadeira && asset.tag) {
      const cleanTag = asset.tag.trim();
      map.set(cleanTag, {
        id: asset.id || cleanTag,
        tag: cleanTag,
        nome: asset.description ? `${cleanTag} - ${asset.description}` : cleanTag,
        fonte: 'patrimonio',
        capacidade: '2.500 kg',
        tipoCombustao: 'GLP'
      });
    }
  });

  // 2. Equipamentos do módulo de GLP (para complementar ou se não houver no patrimônio)
  glpEquipments.forEach(eq => {
    const cleanTag = eq.tag.trim();
    if (!map.has(cleanTag)) {
      map.set(cleanTag, {
        id: cleanTag,
        tag: cleanTag,
        nome: eq.nome ? `${cleanTag} - ${eq.nome}` : cleanTag,
        fonte: 'glp',
        capacidade: eq.capacidadeCarga,
        tipoCombustao: eq.tipoCombustao
      });
    }
  });

  return Array.from(map.values()).sort((a, b) => a.tag.localeCompare(b.tag));
}

/**
 * Calcula a taxa real ou estimada de custo por hora de GLP para cada empilhadeira
 * com base nos registros de troca de botijões P20 do módulo de GLP.
 */
export function calcularTaxasHorariasGlp(
  glpRecords: GlpExchangeRecord[] = []
): Record<string, { custoPorHora: number; isEstimado: boolean; mediaHorasPorBotijao: number }> {
  const result: Record<string, { custoPorHora: number; isEstimado: boolean; mediaHorasPorBotijao: number }> = {};

  // Agrupar registros por empilhadeira e ordenar cronologicamente por horímetro
  const porEmpilhadeira: Record<string, GlpExchangeRecord[]> = {};
  glpRecords.forEach(r => {
    const emp = r.empilhadeira?.toUpperCase().trim() || 'EMP01';
    if (!porEmpilhadeira[emp]) porEmpilhadeira[emp] = [];
    porEmpilhadeira[emp].push(r);
  });

  Object.entries(porEmpilhadeira).forEach(([emp, recs]) => {
    const ordenados = [...recs].sort((a, b) => a.horimetro - b.horimetro);
    let totalHoras = 0;
    let totalCusto = 0;
    let trocasValidas = 0;

    for (let i = 1; i < ordenados.length; i++) {
      const diff = ordenados[i].horimetro - ordenados[i - 1].horimetro;
      // Validação de razoabilidade: uma troca de botijão P20 dura entre 4 e 25 horas
      if (diff >= 3 && diff <= 30) {
        totalHoras += diff;
        totalCusto += ordenados[i].custo || STANDARD_BOTIJAO_COST;
        trocasValidas++;
      }
    }

    if (totalHoras > 0 && trocasValidas >= 2) {
      const custoHora = totalCusto / totalHoras;
      const mediaHoras = totalHoras / trocasValidas;
      result[emp] = {
        custoPorHora: Number(custoHora.toFixed(2)),
        isEstimado: false,
        mediaHorasPorBotijao: Number(mediaHoras.toFixed(1))
      };
    } else {
      result[emp] = {
        custoPorHora: CUSTO_HORA_GLP_REFERENCIA,
        isEstimado: true,
        mediaHorasPorBotijao: 9.8
      };
    }
  });

  // Fallbacks padrão para EMP01 e EMP02 se não houver trocas cadastradas
  if (!result['EMP01'] && !result['EMP-01']) {
    result['EMP01'] = { custoPorHora: CUSTO_HORA_GLP_REFERENCIA, isEstimado: true, mediaHorasPorBotijao: 9.8 };
  }
  if (!result['EMP02'] && !result['EMP-02']) {
    result['EMP02'] = { custoPorHora: CUSTO_HORA_GLP_REFERENCIA, isEstimado: true, mediaHorasPorBotijao: 9.8 };
  }

  return result;
}

/**
 * Obtém a taxa de custo por hora para uma empilhadeira específica (com normalização de tags ex: EMP-01 -> EMP01)
 */
export function getTaxaHoraEmpilhadeira(
  empTag: string,
  taxasMap: Record<string, { custoPorHora: number; isEstimado: boolean; mediaHorasPorBotijao: number }>
): { custoPorHora: number; isEstimado: boolean } {
  const normalized = empTag.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const direct = taxasMap[empTag] || taxasMap[normalized];
  if (direct) return direct;

  // Busca parcial
  for (const [k, v] of Object.entries(taxasMap)) {
    if (k.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() === normalized) {
      return v;
    }
  }

  return { custoPorHora: CUSTO_HORA_GLP_REFERENCIA, isEstimado: true };
}

export const calcularTaxasMediasGlp = calcularTaxasHorariasGlp;

/**
 * Calcula o custo de GLP alocado a uma atividade e o custo por saca
 */
export function calcularCustoGlpAtividade(
  entry: Partial<ProductionEntry>,
  taxasMap: Record<string, { custoPorHora: number; isEstimado: boolean; mediaHorasPorBotijao: number }>
): {
  custoGlpTotal: number;
  custoGlpPorSaca: number;
  horasMaquina: number;
  isEstimado: boolean;
  empilhadeiraTag: string | null;
} {
  if (!entry.empilhadeiraTag) {
    return {
      custoGlpTotal: 0,
      custoGlpPorSaca: 0,
      horasMaquina: 0,
      isEstimado: false,
      empilhadeiraTag: null
    };
  }

  const horasMaquina = timeStringToHours(entry.empilhadeiraHoras || entry.horasProducao);
  const taxaInfo = getTaxaHoraEmpilhadeira(entry.empilhadeiraTag, taxasMap);
  const custoTotal = Number((horasMaquina * taxaInfo.custoPorHora).toFixed(2));
  const sacas = entry.qtddSacas || 0;
  const custoPorSaca = sacas > 0 ? Number((custoTotal / sacas).toFixed(4)) : 0;

  return {
    custoGlpTotal: custoTotal,
    custoGlpPorSaca: custoPorSaca,
    horasMaquina,
    isEstimado: taxaInfo.isEstimado,
    empilhadeiraTag: entry.empilhadeiraTag
  };
}

/**
 * Chave de armazenamento LocalStorage para o controle de equipe por dia
 */
export const STORAGE_KEY_EQUIPE_DIA = 'capricornio_registro_equipe_dia_v1';

/**
 * Carrega o registro de equipe do dia do LocalStorage
 */
export function carregarEquipeDia(data: string): EquipeDisponivelDia {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EQUIPE_DIA);
    if (raw) {
      const parsed: Record<string, EquipeDisponivelDia> = JSON.parse(raw);
      if (parsed[data]) return parsed[data];
    }
  } catch (_) {}

  // Padrão: 8 colaboradores disponíveis com jornada de 8.8h (44h semanais / 5 dias)
  return {
    data,
    colaboradoresDisponiveis: 8,
    jornadaPadraoHoras: 8.8,
    horasJornadaPadrao: '08:48',
    observacoes: ''
  };
}

/**
 * Salva o registro de equipe do dia no LocalStorage
 */
export function salvarEquipeDia(equipe: EquipeDisponivelDia): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EQUIPE_DIA);
    const parsed: Record<string, EquipeDisponivelDia> = raw ? JSON.parse(raw) : {};
    parsed[equipe.data] = {
      ...equipe,
      atualizadoEm: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEY_EQUIPE_DIA, JSON.stringify(parsed));
  } catch (_) {}
}

export interface EquipeDiaResumo {
  data: string;
  colaboradoresDisponiveis: number;
  totalHhDisponivelHoras: number;
  totalHhDisponivelStr: string;
  totalHhUtilizadoHoras: number;
  totalHhUtilizadoStr: string;
  saldoHhNaoAlocadoHoras: number;
  saldoHhNaoAlocadoStr: string;
  taxaAlocacaoPercent: number;
  totalParticipacoes: number;
}

/**
 * Calcula o balanço consolidado de equipe e Horas-Homem para um dia
 */
export function calcularEquipeDiaResumo(
  data: string,
  entries: ProductionEntry[],
  equipe: EquipeDisponivelDia
): EquipeDiaResumo {
  const dayEntries = entries.filter(e => e.data === data);
  const colab = equipe.colaboradoresDisponiveis || 0;
  const jornada = equipe.jornadaPadraoHoras || (equipe.horasJornadaPadrao ? timeStringToHours(equipe.horasJornadaPadrao) : 8.8);
  const totalHhDisponivel = colab * jornada;

  let totalHhUtilizado = 0;
  let totalParticipacoes = 0;
  dayEntries.forEach(entry => {
    totalHhUtilizado += calcularHorasHomemAtividade(entry);
    totalParticipacoes += entry.numColab || 0;
  });

  const saldoHh = totalHhDisponivel - totalHhUtilizado;
  const taxaAlocacao = totalHhDisponivel > 0 
    ? Math.min(100, Math.round((totalHhUtilizado / totalHhDisponivel) * 100)) 
    : 0;

  return {
    data,
    colaboradoresDisponiveis: colab,
    totalHhDisponivelHoras: Number(totalHhDisponivel.toFixed(2)),
    totalHhDisponivelStr: hoursToTimeString(totalHhDisponivel),
    totalHhUtilizadoHoras: Number(totalHhUtilizado.toFixed(2)),
    totalHhUtilizadoStr: hoursToTimeString(totalHhUtilizado),
    saldoHhNaoAlocadoHoras: Number(saldoHh.toFixed(2)),
    saldoHhNaoAlocadoStr: (saldoHh < 0 ? '-' : '') + hoursToTimeString(Math.abs(saldoHh)),
    taxaAlocacaoPercent: taxaAlocacao,
    totalParticipacoes
  };
}

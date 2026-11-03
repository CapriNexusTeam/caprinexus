// src/services/projetosPdcaCalculos.ts
// Motor Determinístico de Cálculos Metodológicos PDCA, Prazos e Indicadores

import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca,
  IndicadorCalculado,
  ProjetoResumoCalculado,
  PdcaFase,
  PDCA_FASES,
  IndicadorFrequencia
} from '../types/projetosPdcaTypes';

/**
 * Retorna a data local no padrão YYYY-MM-DD no fuso de negócio (America/Sao_Paulo).
 */
export function getBusinessDateStr(date: Date = new Date()): string {
  try {
    // Formata usando Intl com fuso explícito
    const formatter = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(date);
    const day = parts.find(p => p.type === 'day')?.value || '01';
    const month = parts.find(p => p.type === 'month')?.value || '01';
    const year = parts.find(p => p.type === 'year')?.value || '2026';
    return `${year}-${month}-${day}`;
  } catch (_) {
    return date.toISOString().split('T')[0];
  }
}

/**
 * Formata data ISO para padrão brasileiro DD/MM/AAAA.
 */
export function formatBrDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

/**
 * Formata número com decimais adequados e separadores brasileiros.
 */
export function formatBrNumber(val?: number | null, decimals: number = 2): string {
  if (val === undefined || val === null || isNaN(val)) return '-';
  return val.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(val) ? 0 : 1,
    maximumFractionDigits: decimals,
  });
}

/**
 * Verifica se a atividade é válida para o ciclo PDCA (não cancelada).
 */
export function isAtividadeValida(a: AtividadePdca): boolean {
  return a.status !== 'Cancelada';
}

/**
 * Verifica se a atividade está concluída.
 */
export function isAtividadeConcluida(a: AtividadePdca): boolean {
  return a.status === 'Concluída';
}

/**
 * Verifica se a atividade está atrasada.
 * Regra: prazo anterior à data atual de negócio e não concluída nem cancelada.
 * Não antecipa o atraso no próprio dia do vencimento (a.prazo < hojeStr).
 */
export function isAtividadeAtrasada(a: AtividadePdca, hojeStr: string = getBusinessDateStr()): boolean {
  if (!isAtividadeValida(a) || isAtividadeConcluida(a)) return false;
  if (!a.prazo) return false;
  return a.prazo < hojeStr;
}

/**
 * Calcula a próxima data prevista para medição com base na frequência e na última data de referência.
 */
export function calcularProximaMedicao(
  dataReferencia: string,
  frequencia: IndicadorFrequencia
): string {
  if (!dataReferencia) return '';
  const [year, month, day] = dataReferencia.split('-').map(Number);
  const d = new Date(year, month - 1, day);

  switch (frequencia) {
    case 'Diária':
      d.setDate(d.getDate() + 1);
      break;
    case 'Semanal':
      d.setDate(d.getDate() + 7);
      break;
    case 'Quinzenal':
      d.setDate(d.getDate() + 15);
      break;
    case 'Mensal':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'Trimestral':
      d.setMonth(d.getMonth() + 3);
      break;
    default:
      d.setDate(d.getDate() + 7);
  }

  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dayStr = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dayStr}`;
}

/**
 * Processa um indicador com suas medições manuais e calcula todos os campos derivados.
 */
export function calcularIndicador(
  indicador: IndicadorPdca,
  todasMedicoes: MedicaoPdca[],
  hojeStr: string = getBusinessDateStr()
): IndicadorCalculado {
  // Filtra medições do indicador
  const doIndicador = todasMedicoes.filter(m => m.indicadorId === indicador.id);

  // Ordenação determinística: dataMedicao ASC, criadoEm ASC
  const medicoesOrdenadas = [...doIndicador].sort((a, b) => {
    if (a.dataMedicao !== b.dataMedicao) {
      return a.dataMedicao.localeCompare(b.dataMedicao);
    }
    return (a.criadoEm || '').localeCompare(b.criadoEm || '');
  });

  if (medicoesOrdenadas.length === 0) {
    const proximaPrevista = indicador.dataInicioAcompanhamento || hojeStr;
    return {
      indicador,
      numeroMedicoes: 0,
      dataUltimaMedicao: null,
      ultimoValor: null,
      variacaoLinhaBase: null,
      percentualCaminhoMeta: null,
      situacaoResultado: 'Sem medições',
      proximaMedicaoPrevista: proximaPrevista,
      medicoesOrdenadas: []
    };
  }

  const ultimaMedicao = medicoesOrdenadas[medicoesOrdenadas.length - 1];
  const ultimoValor = ultimaMedicao.valor;
  const variacaoLinhaBase = ultimoValor - indicador.linhaDeBase;

  // Cálculo do percentual do caminho até a meta
  let denominador = 0;
  let numerador = 0;

  if (indicador.sentido === 'Menor é melhor') {
    denominador = indicador.linhaDeBase - indicador.meta;
    numerador = indicador.linhaDeBase - ultimoValor;
  } else {
    // Maior é melhor
    denominador = indicador.meta - indicador.linhaDeBase;
    numerador = ultimoValor - indicador.linhaDeBase;
  }

  let percentualCaminhoMeta: number | null = null;
  if (denominador !== 0) {
    percentualCaminhoMeta = Math.round((numerador / denominador) * 1000) / 10;
  }

  // Situação do Resultado
  let situacaoResultado: IndicadorCalculado['situacaoResultado'] = 'Sem melhora';

  if (indicador.sentido === 'Maior é melhor') {
    if (ultimoValor >= indicador.meta) {
      situacaoResultado = 'Meta atingida';
    } else if (ultimoValor > indicador.linhaDeBase) {
      situacaoResultado = 'Em evolução';
    } else if (ultimoValor === indicador.linhaDeBase) {
      situacaoResultado = 'Sem melhora';
    } else {
      situacaoResultado = 'Piorou';
    }
  } else {
    // Menor é melhor
    if (ultimoValor <= indicador.meta) {
      situacaoResultado = 'Meta atingida';
    } else if (ultimoValor < indicador.linhaDeBase) {
      situacaoResultado = 'Em evolução';
    } else if (ultimoValor === indicador.linhaDeBase) {
      situacaoResultado = 'Sem melhora';
    } else {
      situacaoResultado = 'Piorou';
    }
  }

  // Próxima medição prevista baseada na data da última medição
  const proximaMedicaoPrevista = calcularProximaMedicao(ultimaMedicao.dataMedicao, indicador.frequencia);

  return {
    indicador,
    numeroMedicoes: medicoesOrdenadas.length,
    dataUltimaMedicao: ultimaMedicao.dataMedicao,
    ultimoValor,
    variacaoLinhaBase,
    percentualCaminhoMeta,
    situacaoResultado,
    proximaMedicaoPrevista,
    medicoesOrdenadas
  };
}

/**
 * Calcula o resumo consolidado do projeto e de suas atividades e indicadores.
 */
export function calcularResumoProjeto(
  projeto: ProjetoPdca,
  atividades: AtividadePdca[],
  indicadores: IndicadorPdca[],
  medicoes: MedicaoPdca[],
  hojeStr: string = getBusinessDateStr()
): ProjetoResumoCalculado {
  const ativs = atividades.filter(a => a.projetoId === projeto.id);
  const validas = ativs.filter(isAtividadeValida);
  const concluidas = validas.filter(isAtividadeConcluida);

  const atividadesValidasTotal = validas.length;
  const atividadesConcluidasTotal = concluidas.length;

  const percentualTotalConcluido = atividadesValidasTotal === 0
    ? 0
    : Math.round((atividadesConcluidasTotal / atividadesValidasTotal) * 1000) / 10;

  // Por fase
  const percentualPorFase: ProjetoResumoCalculado['percentualPorFase'] = {
    P: { totalValidas: 0, totalConcluidas: 0, percentual: null },
    D: { totalValidas: 0, totalConcluidas: 0, percentual: null },
    C: { totalValidas: 0, totalConcluidas: 0, percentual: null },
    A: { totalValidas: 0, totalConcluidas: 0, percentual: null },
  };

  const fasesOrdem: PdcaFase[] = ['P', 'D', 'C', 'A'];

  fasesOrdem.forEach(f => {
    const fValidas = validas.filter(a => a.fase === f);
    const fConcluidas = fValidas.filter(isAtividadeConcluida);
    const perc = fValidas.length === 0
      ? null
      : Math.round((fConcluidas.length / fValidas.length) * 1000) / 10;

    percentualPorFase[f] = {
      totalValidas: fValidas.length,
      totalConcluidas: fConcluidas.length,
      percentual: perc
    };
  });

  // Fase atual: primeira fase com atividades válidas pendentes na ordem P -> D -> C -> A
  let faseAtual: ProjetoResumoCalculado['faseAtual'] = 'Sem atividades';
  if (atividadesValidasTotal === 0) {
    faseAtual = 'Sem atividades';
  } else if (atividadesConcluidasTotal === atividadesValidasTotal) {
    faseAtual = 'Concluído';
  } else {
    for (const f of fasesOrdem) {
      const fValidas = validas.filter(a => a.fase === f);
      const fPendentes = fValidas.filter(a => !isAtividadeConcluida(a));
      if (fPendentes.length > 0) {
        faseAtual = f;
        break;
      }
    }
  }

  // Atividades atrasadas
  const atividadesAtrasadas = validas.filter(a => isAtividadeAtrasada(a, hojeStr)).length;

  // Situação do prazo do projeto
  let situacaoPrazo: ProjetoResumoCalculado['situacaoPrazo'] = 'Em dia';
  if (atividadesValidasTotal === 0) {
    situacaoPrazo = 'Sem atividades';
  } else if (atividadesConcluidasTotal === atividadesValidasTotal) {
    situacaoPrazo = 'Concluído';
  } else if (projeto.prazoFinal && projeto.prazoFinal < hojeStr) {
    situacaoPrazo = 'Prazo vencido';
  } else if (atividadesAtrasadas > 0) {
    situacaoPrazo = 'Atenção';
  } else {
    situacaoPrazo = 'Em dia';
  }

  // Indicadores do projeto
  const indicsDoProjeto = indicadores.filter(i => i.projetoId === projeto.id);
  const indicadoresCalculados = indicsDoProjeto.map(ind => calcularIndicador(ind, medicoes, hojeStr));

  // Resultado geral de metas
  let resultadoMetasGeral: ProjetoResumoCalculado['resultadoMetasGeral'] = 'Sem medições';
  if (indicadoresCalculados.length > 0) {
    const comMedicoes = indicadoresCalculados.filter(i => i.numeroMedicoes > 0);
    if (comMedicoes.length === 0) {
      resultadoMetasGeral = 'Sem medições';
    } else {
      const atingidas = comMedicoes.filter(i => i.situacaoResultado === 'Meta atingida');
      if (atingidas.length === comMedicoes.length) {
        resultadoMetasGeral = 'Todas atingidas';
      } else if (atingidas.length > 0) {
        resultadoMetasGeral = 'Parcialmente atingidas';
      } else {
        resultadoMetasGeral = 'Nenhuma atingida';
      }
    }
  }

  return {
    projeto,
    atividadesValidasTotal,
    atividadesConcluidasTotal,
    percentualTotalConcluido,
    percentualPorFase,
    faseAtual,
    atividadesAtrasadas,
    situacaoPrazo,
    indicadoresCalculados,
    resultadoMetasGeral
  };
}


/**
 * MÓDULO CENTRAL DE CALENDÁRIO PRODUTIVO E DIAS ÚTEIS
 * CAPRI_NEXUS — Fila de Maquinação (PCP e Simuladores)
 * 
 * Regras Obrigatórias Homologadas:
 * 1. Dias produtivos = Segunda-feira a Sexta-feira
 * 2. Sábados e Domingos NÃO são produtivos
 * 3. Feriados Nacionais, Estaduais e Municipais NÃO são dias úteis produtivos
 * 4. Distinção rigorosa entre Feriado, Ponto Facultativo e Dia Útil:
 *    - Feriado = Dia não trabalhado por lei
 *    - Ponto facultativo = Trabalho operacional normal (a menos que configurado o contrário)
 *    - Dia útil = Segunda a sexta sem feriado
 * 5. Algoritmo astronômico Meeus/Jones/Butcher para cálculo de Páscoa e feriados móveis em qualquer ano
 */

export type TipoDiaCalendario = 
  | 'UTIL'
  | 'FERIADO_NACIONAL'
  | 'FERIADO_ESTADUAL'
  | 'FERIADO_MUNICIPAL'
  | 'PONTO_FACULTATIVO'
  | 'FINAL_DE_SEMANA';

export type CategoriaDiaCalendario = 'Dia útil' | 'Feriado' | 'Ponto facultativo' | 'Final de semana';

export interface CalendarioDiaInfo {
  dataIso: string; // YYYY-MM-DD
  nome: string;
  tipo: TipoDiaCalendario;
  categoria: CategoriaDiaCalendario;
  isProdutivo: boolean;
  legislacao?: string;
  descricao?: string;
}

export interface ConfiguracaoCalendarioPCP {
  considerarFeriadosNacionais: boolean;
  considerarFeriadosEstaduais: boolean;
  considerarFeriadosMunicipais: boolean;
  trabalharPontosFacultativos: boolean; // default true: ponto facultativo é produtivo na indústria/armazém
  diasNaoTrabalhadosExtras?: string[]; // YYYY-MM-DD
  diasTrabalhadosExtras?: string[]; // YYYY-MM-DD
}

export const CONFIGURACAO_CALENDARIO_PADRAO: ConfiguracaoCalendarioPCP = {
  considerarFeriadosNacionais: true,
  considerarFeriadosEstaduais: true,
  considerarFeriadosMunicipais: true,
  trabalharPontosFacultativos: true,
  diasNaoTrabalhadosExtras: [],
  diasTrabalhadosExtras: []
};

/**
 * Calcula a data do Domingo de Páscoa no calendário Gregoriano usando o
 * algoritmo de Meeus/Jones/Butcher. Válido para qualquer ano (passado, presente e futuro).
 */
export function calcularDomingoPascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mesPascoa = Math.floor((h + l - 7 * m + 114) / 31);
  const diaPascoa = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(Date.UTC(ano, mesPascoa - 1, diaPascoa, 12, 0, 0));
}

/**
 * Adiciona ou subtrai dias de uma data UTC sem distorção de fuso horário
 */
function adicionarDiasUtc(data: Date, dias: number): string {
  const d = new Date(data.getTime());
  d.setUTCDate(d.getUTCDate() + dias);
  const ano = d.getUTCFullYear();
  const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(d.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Formata partes YYYY-MM-DD
 */
function formatarIso(ano: number, mes: number, dia: number): string {
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * Retorna todos os feriados e pontos facultativos mapeados para um ano específico.
 * Distingue formalmente Feriados Nacionais, Estaduais, Municipais e Pontos Facultativos.
 */
export function getFeriadosEPontosDoAno(ano: number): Map<string, CalendarioDiaInfo> {
  const mapa = new Map<string, CalendarioDiaInfo>();

  // ==========================================
  // 1. FERIADOS NACIONAIS FIXOS POR LEI
  // ==========================================
  mapa.set(formatarIso(ano, 1, 1), {
    dataIso: formatarIso(ano, 1, 1),
    nome: 'Confraternização Universal (Ano Novo)',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  mapa.set(formatarIso(ano, 4, 21), {
    dataIso: formatarIso(ano, 4, 21),
    nome: 'Tiradentes',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  mapa.set(formatarIso(ano, 5, 1), {
    dataIso: formatarIso(ano, 5, 1),
    nome: 'Dia Mundial do Trabalho',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  mapa.set(formatarIso(ano, 9, 7), {
    dataIso: formatarIso(ano, 9, 7),
    nome: 'Independência do Brasil',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  mapa.set(formatarIso(ano, 10, 12), {
    dataIso: formatarIso(ano, 10, 12),
    nome: 'Nossa Senhora Aparecida (Padroeira do Brasil)',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 6.802/1980'
  });

  mapa.set(formatarIso(ano, 11, 2), {
    dataIso: formatarIso(ano, 11, 2),
    nome: 'Finados',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  mapa.set(formatarIso(ano, 11, 15), {
    dataIso: formatarIso(ano, 11, 15),
    nome: 'Proclamação da República',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  // A partir de 2024, o Dia da Consciência Negra é feriado nacional oficial
  if (ano >= 2024) {
    mapa.set(formatarIso(ano, 11, 20), {
      dataIso: formatarIso(ano, 11, 20),
      nome: 'Dia Nacional de Zumbi e da Consciência Negra',
      tipo: 'FERIADO_NACIONAL',
      categoria: 'Feriado',
      isProdutivo: false,
      legislacao: 'Lei Federal nº 14.759/2023'
    });
  }

  mapa.set(formatarIso(ano, 12, 25), {
    dataIso: formatarIso(ano, 12, 25),
    nome: 'Natal',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 10.607/2002'
  });

  // ==========================================
  // 2. FERIADOS MÓVEIS (BASEADOS NA PÁSCOA)
  // ==========================================
  const domingoPascoa = calcularDomingoPascoa(ano);

  // Sexta-feira Santa (Paixão de Cristo) = Domingo de Páscoa - 2 dias (Feriado Nacional por Lei nº 9.093/1995)
  const sextaFeiraSantaIso = adicionarDiasUtc(domingoPascoa, -2);
  mapa.set(sextaFeiraSantaIso, {
    dataIso: sextaFeiraSantaIso,
    nome: 'Sexta-feira Santa (Paixão de Cristo)',
    tipo: 'FERIADO_NACIONAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Federal nº 9.093/1995'
  });

  // ==========================================
  // 3. FERIADOS ESTADUAIS E MUNICIPAIS (SÃO PAULO / OURINHOS)
  // ==========================================
  // 09/07: Revolução Constitucionalista de 1932 (Feriado Estadual SP)
  mapa.set(formatarIso(ano, 7, 9), {
    dataIso: formatarIso(ano, 7, 9),
    nome: 'Revolução Constitucionalista de 1932',
    tipo: 'FERIADO_ESTADUAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Estadual SP nº 9.497/1997'
  });

  // 13/12: Padroeiro de Ourinhos / Santa Luzia (Feriado Municipal Ourinhos)
  mapa.set(formatarIso(ano, 12, 13), {
    dataIso: formatarIso(ano, 12, 13),
    nome: 'Padroeiro Municipal de Ourinhos',
    tipo: 'FERIADO_MUNICIPAL',
    categoria: 'Feriado',
    isProdutivo: false,
    legislacao: 'Lei Municipal de Ourinhos/SP'
  });

  // ==========================================
  // 4. PONTOS FACULTATIVOS OFICIAIS (GOVERNO FEDERAL)
  // NOTA: Por regra estrita, ponto facultativo NÃO é tratado como feriado
  // e é dia útil produtivo por padrão (isProdutivo = true).
  // ==========================================
  // Carnaval (Segunda e Terça)
  const carnavalSegundaIso = adicionarDiasUtc(domingoPascoa, -48);
  mapa.set(carnavalSegundaIso, {
    dataIso: carnavalSegundaIso,
    nome: 'Carnaval (Segunda-feira)',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI (Ponto Facultativo)'
  });

  const carnavalTercaIso = adicionarDiasUtc(domingoPascoa, -47);
  mapa.set(carnavalTercaIso, {
    dataIso: carnavalTercaIso,
    nome: 'Carnaval (Terça-feira)',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI (Ponto Facultativo)'
  });

  // Quarta-feira de Cinzas
  const quartaCinzasIso = adicionarDiasUtc(domingoPascoa, -46);
  mapa.set(quartaCinzasIso, {
    dataIso: quartaCinzasIso,
    nome: 'Quarta-feira de Cinzas (até 14h)',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI (Ponto Facultativo)'
  });

  // Corpus Christi (Páscoa + 60 dias)
  const corpusChristiIso = adicionarDiasUtc(domingoPascoa, 60);
  mapa.set(corpusChristiIso, {
    dataIso: corpusChristiIso,
    nome: 'Corpus Christi',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI (Ponto Facultativo Federal)'
  });

  // 28/10: Dia do Servidor Público
  mapa.set(formatarIso(ano, 10, 28), {
    dataIso: formatarIso(ano, 10, 28),
    nome: 'Dia do Servidor Público',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI'
  });

  // 24/12: Véspera de Natal (após 14h)
  mapa.set(formatarIso(ano, 12, 24), {
    dataIso: formatarIso(ano, 12, 24),
    nome: 'Véspera de Natal (após 14h)',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI'
  });

  // 31/12: Véspera de Ano Novo (após 14h)
  mapa.set(formatarIso(ano, 12, 31), {
    dataIso: formatarIso(ano, 12, 31),
    nome: 'Véspera de Ano Novo (após 14h)',
    tipo: 'PONTO_FACULTATIVO',
    categoria: 'Ponto facultativo',
    isProdutivo: true,
    legislacao: 'Portaria Federal MGI'
  });

  return mapa;
}

// Cache em memória por ano para altíssima performance de cálculo dinâmico
const cacheFeriadosPorAno = new Map<number, Map<string, CalendarioDiaInfo>>();

function obterMapaFeriadosAno(ano: number): Map<string, CalendarioDiaInfo> {
  if (!cacheFeriadosPorAno.has(ano)) {
    cacheFeriadosPorAno.set(ano, getFeriadosEPontosDoAno(ano));
  }
  return cacheFeriadosPorAno.get(ano)!;
}

/**
 * Obtém a análise detalhada de qualquer data no formato ISO YYYY-MM-DD
 */
export function obterInfoDiaCalendario(
  dataIso: string,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): CalendarioDiaInfo {
  if (!dataIso || dataIso.length < 10) {
    return {
      dataIso,
      nome: 'Data Inválida',
      tipo: 'UTIL',
      categoria: 'Dia útil',
      isProdutivo: true
    };
  }

  const ano = parseInt(dataIso.slice(0, 4), 10);
  const mapaAno = obterMapaFeriadosAno(ano);

  // Determina dia da semana (0 = Domingo, 1 = Segunda, ..., 6 = Sábado)
  // Usa UTC para evitar problemas de fuso horário local
  const d = new Date(`${dataIso}T12:00:00Z`);
  const dayOfWeek = d.getUTCDay();
  const isFimDeSemana = dayOfWeek === 0 || dayOfWeek === 6;

  // Se o dia tiver sido explicitamente forçado como não trabalhado
  if (config.diasNaoTrabalhadosExtras && config.diasNaoTrabalhadosExtras.includes(dataIso)) {
    return {
      dataIso,
      nome: 'Dia Não Trabalhado (Personalizado)',
      tipo: 'FERIADO_MUNICIPAL',
      categoria: 'Feriado',
      isProdutivo: false,
      descricao: 'Configuração manual da unidade'
    };
  }

  // Se o dia tiver sido explicitamente forçado como trabalhado (ex: turno especial em feriado)
  if (config.diasTrabalhadosExtras && config.diasTrabalhadosExtras.includes(dataIso)) {
    return {
      dataIso,
      nome: 'Turno Extra / Dia Produtivo',
      tipo: 'UTIL',
      categoria: 'Dia útil',
      isProdutivo: true
    };
  }

  // Verifica se é final de semana (Sábado ou Domingo)
  if (isFimDeSemana) {
    const nomeFimSemana = dayOfWeek === 0 ? 'Domingo' : 'Sábado';
    return {
      dataIso,
      nome: nomeFimSemana,
      tipo: 'FINAL_DE_SEMANA',
      categoria: 'Final de semana',
      isProdutivo: false
    };
  }

  // Verifica se está na base de feriados e pontos facultativos
  const itemCadastrado = mapaAno.get(dataIso);
  if (itemCadastrado) {
    // 1. Feriado Nacional
    if (itemCadastrado.tipo === 'FERIADO_NACIONAL') {
      const deveConsiderar = config.considerarFeriadosNacionais;
      return {
        ...itemCadastrado,
        isProdutivo: !deveConsiderar
      };
    }

    // 2. Feriado Estadual
    if (itemCadastrado.tipo === 'FERIADO_ESTADUAL') {
      const deveConsiderar = config.considerarFeriadosEstaduais;
      return {
        ...itemCadastrado,
        isProdutivo: !deveConsiderar
      };
    }

    // 3. Feriado Municipal
    if (itemCadastrado.tipo === 'FERIADO_MUNICIPAL') {
      const deveConsiderar = config.considerarFeriadosMunicipais;
      return {
        ...itemCadastrado,
        isProdutivo: !deveConsiderar
      };
    }

    // 4. Ponto Facultativo
    if (itemCadastrado.tipo === 'PONTO_FACULTATIVO') {
      // Regra: Não tratar ponto facultativo automaticamente como feriado.
      // Por padrão trabalhaPontosFacultativos = true (dia produtivo).
      const ehProdutivo = config.trabalharPontosFacultativos;
      return {
        ...itemCadastrado,
        isProdutivo: ehProdutivo
      };
    }
  }

  // Segunda a sexta normal sem feriado
  return {
    dataIso,
    nome: 'Dia Útil de Operação',
    tipo: 'UTIL',
    categoria: 'Dia útil',
    isProdutivo: true
  };
}

/**
 * Retorna true se a data for um dia útil e produtivo de operação
 * (Segunda a sexta, não é feriado nem final de semana, pontos facultativos trabalhados)
 */
export function isDiaProdutivo(
  dataIso: string,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): boolean {
  return obterInfoDiaCalendario(dataIso, config).isProdutivo;
}

/**
 * Adiciona 1 dia corrido no formato YYYY-MM-DD
 */
export function somarUmDiaIso(dataIso: string): string {
  const [ano, mes, dia] = dataIso.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia, 12, 0, 0));
  d.setUTCDate(d.getUTCDate() + 1);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Garante que a data base caia em um dia útil de produção.
 * Se cair em sábado, domingo ou feriado, avança automaticamente para o próximo dia útil.
 * @param dataIso Data inicial (YYYY-MM-DD)
 * @param permitirHojeSeProdutivo Se true e a dataIso já for útil, retorna ela mesma.
 */
export function obterProximoDiaProdutivo(
  dataIso: string,
  permitirHojeSeProdutivo: boolean = true,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): string {
  let curr = dataIso;

  if (permitirHojeSeProdutivo && isDiaProdutivo(curr, config)) {
    return curr;
  }

  // Se não puder usar a data de hoje ou se ela não for produtiva, avança até o próximo dia útil
  curr = somarUmDiaIso(curr);
  let tentativas = 0;
  while (!isDiaProdutivo(curr, config) && tentativas < 60) {
    curr = somarUmDiaIso(curr);
    tentativas++;
  }

  return curr;
}

/**
 * MOTOR DE CÁLCULO CENTRAL DE DIAS ÚTEIS DE PRODUÇÃO
 * 
 * Avança estritamente pelos dias úteis produtivos (segunda a sexta, pulando feriados).
 * 
 * Regra Matemática:
 * - Começa no primeiro dia útil disponível `dia1`.
 * - Se `diasUteisNecessarios <= 0`, a conclusão é o próprio `dia1`.
 * - Se `diasUteisNecessarios > 0`, consome jornadas de produção:
 *   Ex: 1 dia de trabalho iniciando na segunda é concluído na própria segunda.
 *   Ex: 1,5 dias de trabalho iniciando na segunda é concluído na terça.
 *   Ex: 7,2 dias de trabalho iniciando na segunda: consome 7 dias inteiros + 0,2 do 8º dia,
 *       concluindo no 8º dia útil de produção (pulando fins de semana e feriados).
 * 
 * @param dataBase Data de início ou data atual (YYYY-MM-DD)
 * @param diasUteis Quantidade de dias úteis de produção necessários
 * @param config Configuração do calendário
 */
export function avancarDiasProdutivos(
  dataBase: string,
  diasUteis: number,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): string {
  // 1. Encontra o primeiro dia produtivo válido a partir da dataBase
  let dataAtual = obterProximoDiaProdutivo(dataBase, true, config);

  if (diasUteis <= 0) {
    return dataAtual;
  }

  // Número total de dias úteis que o volume ocupará no calendário
  // Ex: 0.5 dia -> ocupa 1 dia útil (o dia inicial)
  // Ex: 1.0 dia -> ocupa 1 dia útil (o dia inicial)
  // Ex: 1.2 dias -> ocupa 2 dias úteis
  // Ex: 7.2 dias -> ocupa 8 dias úteis
  const diasUteisParaOcupar = Math.max(1, Math.ceil(diasUteis));

  // Precisamos avançar (diasUteisParaOcupar - 1) dias úteis a partir de dataAtual
  let passosRestantes = diasUteisParaOcupar - 1;
  let seguranca = 0;

  while (passosRestantes > 0 && seguranca < 500) {
    dataAtual = somarUmDiaIso(dataAtual);
    if (isDiaProdutivo(dataAtual, config)) {
      passosRestantes--;
    }
    seguranca++;
  }

  return dataAtual;
}

/**
 * Calcula a "Data Disponível para Iniciar" para um novo lote ou nova guia,
 * baseada no volume de sacas aguardando à sua frente e na produção média diária.
 * 
 * Regra Homologada:
 * - Se a fila atual for zero, a data disponível para iniciar é hoje (se útil) ou o próximo dia útil.
 * - Se a fila demorar `diasFila` dias de trabalho:
 *   Se a fila terminar em uma sexta-feira e a próxima data cair em sábado, domingo ou feriado,
 *   avança automaticamente para o próximo dia útil de produção.
 */
export function calcularDataDisponivelInicio(
  filaAtualSacas: number,
  producaoMedia: number,
  dataBase: string,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): { dataInicio: string; diasEsperaUteis: number } {
  const safeProdMedia = Math.max(1, producaoMedia);
  const diasEspera = filaAtualSacas > 0 ? filaAtualSacas / safeProdMedia : 0;
  const diasEsperaArredondados = Math.round(diasEspera * 10) / 10;

  // Primeiro dia útil da data base
  const primeiroDiaUtil = obterProximoDiaProdutivo(dataBase, true, config);

  if (filaAtualSacas <= 0 || diasEspera <= 0) {
    return {
      dataInicio: primeiroDiaUtil,
      diasEsperaUteis: 0
    };
  }

  // Se a fila precisar de N dias de produção:
  // Ex: 1 dia de fila consome todo o dia 1. A liberação para o próximo lote ocorre no DIA ÚTIL SEGUINTE!
  // Ex: 0.5 dia de fila consome metade do dia 1. O novo lote pode iniciar ainda no DIA 1!
  // Ex: 2.0 dias de fila consome dia 1 e dia 2. O novo lote inicia no DIA ÚTIL 3!
  const diasInteirosFila = Math.floor(diasEspera);

  let dataLiberacao = primeiroDiaUtil;
  let passos = diasInteirosFila;
  let seguranca = 0;

  while (passos > 0 && seguranca < 500) {
    dataLiberacao = somarUmDiaIso(dataLiberacao);
    if (isDiaProdutivo(dataLiberacao, config)) {
      passos--;
    }
    seguranca++;
  }

  // Garante que a data calculada caia em um dia útil produtivo
  dataLiberacao = obterProximoDiaProdutivo(dataLiberacao, true, config);

  return {
    dataInicio: dataLiberacao,
    diasEsperaUteis: diasEsperaArredondados
  };
}

/**
 * Conta quantos dias úteis de produção existem entre duas datas (inclusive)
 */
export function contarDiasProdutivosEntre(
  dataInicioIso: string,
  dataFimIso: string,
  config: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): number {
  if (dataInicioIso > dataFimIso) return 0;
  let curr = dataInicioIso;
  let count = 0;
  let seguranca = 0;

  while (curr <= dataFimIso && seguranca < 1000) {
    if (isDiaProdutivo(curr, config)) {
      count++;
    }
    curr = somarUmDiaIso(curr);
    seguranca++;
  }

  return count;
}

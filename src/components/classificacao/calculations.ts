import { GuiaRebeneficio, ProducaoApontamento, SimuladorNovoClienteResultado, SimuladorConsultaGuiaResultado } from './types';

/**
 * Adiciona dias corridos a uma data no formato YYYY-MM-DD
 */
export function somarDias(dataBase: string | Date, dias: number): string {
  const d = typeof dataBase === 'string' ? new Date(`${dataBase}T12:00:00`) : new Date(dataBase);
  d.setDate(d.getDate() + Math.ceil(dias));
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converte valor de data vindo do Excel (serial number, Date ou string) para YYYY-MM-DD
 */
export function parseExcelDate(val: any): string {
  if (!val && val !== 0) return '';
  
  // Se for objeto Date do Javascript
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return '';
    return val.toISOString().split('T')[0];
  }

  // Se for número ou string puramente numérica representando serial do Excel (ex: 45027)
  const numVal = Number(val);
  if (!isNaN(numVal) && !String(val).includes('-') && !String(val).includes('/')) {
    if (numVal > 1000 && numVal < 100000) {
      // Excel conta dias desde 30/12/1899 (25569 dias até 01/01/1970)
      const dateMs = Math.round((numVal - 25569) * 86400 * 1000);
      const jsDate = new Date(dateMs);
      if (!isNaN(jsDate.getTime())) {
        return jsDate.toISOString().split('T')[0];
      }
    }
  }

  const str = String(val).trim();
  // Se já for DD/MM/AAAA
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split('/');
    return `${y}-${m}-${d}`;
  }

  // Se for YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.substring(0, 10);
  }

  return str;
}

/**
 * Formata data (YYYY-MM-DD, DD/MM/AAAA ou serial do Excel 45027) para o padrão visual DD/MM/AAAA
 */
export function formatarDataBr(dataStr?: string | number): string {
  if (!dataStr) return '-';
  const str = String(dataStr).trim();
  if (str === '' || str === '-') return '-';

  // Se for número serial do Excel (ex: 45027)
  const num = Number(str);
  if (!isNaN(num) && !str.includes('/') && !str.includes('-') && num > 1000 && num < 100000) {
    const parsedIso = parseExcelDate(num);
    if (parsedIso && parsedIso.includes('-')) {
      const p = parsedIso.split('-');
      return `${p[2]}/${p[1]}/${p[0]}`;
    }
  }

  if (str.includes('/')) return str;
  const parts = str.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return str;
}

/**
 * Retorna a data de hoje no formato YYYY-MM-DD
 */
export function getHojeStr(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface MetricasProdutividadeResultado {
  media30Dias: number; // Média por dia trabalhado/apontado nos últimos 30 dias
  media30DiasCorridos: number; // Total de sacas dividido por 30 dias corridos
  diasApontados30Dias: number;
  totalSacas30Dias: number;
  mediaGeral: number;
  totalSacasGeral: number;
  diasApontadosGeral: number;
  maiorProducaoDia: number;
  dataMaiorProducaoDia: string;
}

/**
 * Calcula métricas de produtividade a partir dos apontamentos diários de produção.
 * Foca na média dos dias trabalhados nos últimos 30 dias.
 */
export function calcularMetricasApontamentos(
  apontamentos: ProducaoApontamento[] = [],
  fallbackNominal: number = 800
): MetricasProdutividadeResultado {
  if (!apontamentos || apontamentos.length === 0) {
    return {
      media30Dias: fallbackNominal,
      media30DiasCorridos: Math.round(fallbackNominal * 22 / 30),
      diasApontados30Dias: 0,
      totalSacas30Dias: 0,
      mediaGeral: fallbackNominal,
      totalSacasGeral: 0,
      diasApontadosGeral: 0,
      maiorProducaoDia: 0,
      dataMaiorProducaoDia: ''
    };
  }

  // 1. Agrupar volume por data de apontamento
  const sacasPorDia = new Map<string, number>();
  let totalSacasGeral = 0;

  apontamentos.forEach(item => {
    const qtd = Number(item.sacasProduzidas) || 0;
    if (qtd > 0 && item.data) {
      const dataStr = item.data.substring(0, 10);
      sacasPorDia.set(dataStr, (sacasPorDia.get(dataStr) || 0) + qtd);
      totalSacasGeral += qtd;
    }
  });

  const diasApontadosGeral = sacasPorDia.size;
  if (diasApontadosGeral === 0) {
    return {
      media30Dias: fallbackNominal,
      media30DiasCorridos: Math.round(fallbackNominal * 22 / 30),
      diasApontados30Dias: 0,
      totalSacas30Dias: 0,
      mediaGeral: fallbackNominal,
      totalSacasGeral: 0,
      diasApontadosGeral: 0,
      maiorProducaoDia: 0,
      dataMaiorProducaoDia: ''
    };
  }

  const mediaGeral = Math.round(totalSacasGeral / diasApontadosGeral);

  // 2. Maior produção em um único dia (Recorde / Pico)
  let maiorProducaoDia = 0;
  let dataMaiorProducaoDia = '';
  sacasPorDia.forEach((sacas, diaStr) => {
    if (sacas > maiorProducaoDia) {
      maiorProducaoDia = sacas;
      dataMaiorProducaoDia = diaStr;
    }
  });

  // 3. Janela dos últimos 30 dias corridos
  const hoje = new Date();
  const hojeStr = getHojeStr();
  const data30DiasAtras = new Date();
  data30DiasAtras.setDate(hoje.getDate() - 30);
  const limite30DiasStr = data30DiasAtras.toISOString().split('T')[0];

  let totalSacas30Dias = 0;
  let diasApontados30Dias = 0;

  sacasPorDia.forEach((sacas, diaStr) => {
    if (diaStr >= limite30DiasStr && diaStr <= hojeStr) {
      totalSacas30Dias += sacas;
      diasApontados30Dias++;
    }
  });

  // Se houver apontamentos nos últimos 30 dias civis:
  if (diasApontados30Dias > 0) {
    const media30Dias = Math.round(totalSacas30Dias / diasApontados30Dias);
    const media30DiasCorridos = Math.round(totalSacas30Dias / 30);
    return {
      media30Dias,
      media30DiasCorridos,
      diasApontados30Dias,
      totalSacas30Dias,
      mediaGeral,
      totalSacasGeral,
      diasApontadosGeral,
      maiorProducaoDia,
      dataMaiorProducaoDia
    };
  }

  // Se não houver apontamentos exatamente dentro dos últimos 30 dias de calendário civil
  // (ex: dados históricos ou de teste lançados no mês passado), usamos a janela de 30 dias a partir da data mais recente:
  const datasOrdenadas = Array.from(sacasPorDia.keys()).sort().reverse();
  const dataMaisRecente = datasOrdenadas[0];
  const dRecente = new Date(`${dataMaisRecente}T12:00:00`);
  const dRecenteMenos30 = new Date(dRecente);
  dRecenteMenos30.setDate(dRecente.getDate() - 30);
  const limiteRecenteStr = dRecenteMenos30.toISOString().split('T')[0];

  let totalRecente = 0;
  let diasRecentes = 0;
  sacasPorDia.forEach((sacas, diaStr) => {
    if (diaStr >= limiteRecenteStr && diaStr <= dataMaisRecente) {
      totalRecente += sacas;
      diasRecentes++;
    }
  });

  const media30Dias = diasRecentes > 0 ? Math.round(totalRecente / diasRecentes) : mediaGeral;
  const totalConsiderado = totalRecente > 0 ? totalRecente : totalSacasGeral;
  const media30DiasCorridos = Math.round(totalConsiderado / 30);

  return {
    media30Dias,
    media30DiasCorridos,
    diasApontados30Dias: diasRecentes > 0 ? diasRecentes : diasApontadosGeral,
    totalSacas30Dias: totalConsiderado,
    mediaGeral,
    totalSacasGeral,
    diasApontadosGeral,
    maiorProducaoDia,
    dataMaiorProducaoDia
  };
}

/**
 * Calcula a Média de Produção Diária (últimos 30 dias)
 * Regra: baseia-se prioritariamente nos apontamentos diários de produtividade dos últimos 30 dias.
 */
export function calcularMediaProducaoDiaria(
  guias: GuiaRebeneficio[] = [], 
  apontamentos?: ProducaoApontamento[],
  fallbackProducaoNominal: number = 800
): number {
  if (apontamentos && apontamentos.length > 0) {
    const metricas = calcularMetricasApontamentos(apontamentos, fallbackProducaoNominal);
    if (metricas.media30Dias > 0) {
      return metricas.media30Dias;
    }
  }

  // Fallback secundário: busca produção lançada nas próprias guias
  const hoje = new Date();
  const limite30Dias = new Date();
  limite30Dias.setDate(hoje.getDate() - 30);

  let somaProducaoUltimos30Dias = 0;
  let countDiasComApontamento = 0;

  for (const g of guias) {
    if (typeof g.producaoDia === 'number' && g.producaoDia > 0) {
      const dataStr = g.dataProducao || g.dataEnvio;
      if (dataStr) {
        const d = new Date(`${dataStr}T12:00:00`);
        if (d >= limite30Dias && d <= hoje) {
          somaProducaoUltimos30Dias += g.producaoDia;
          countDiasComApontamento++;
        }
      }
    }
  }

  if (somaProducaoUltimos30Dias > 0 && countDiasComApontamento > 0) {
    return Math.round(somaProducaoUltimos30Dias / countDiasComApontamento);
  }

  // Fallback seguro enquanto não houver lançamentos de produção nos últimos 30 dias
  return fallbackProducaoNominal;
}

/**
 * Calcula a Produção Média Diária com base nos últimos 60 dias corridos
 * Especialmente desenvolvido para o Dashboard de Apresentação / Modo TV
 */
export function calcularMediaProducao60Dias(
  apontamentos: ProducaoApontamento[] = [],
  guias: GuiaRebeneficio[] = [],
  fallbackNominal: number = 800
): {
  media60Dias: number;
  totalSacas60Dias: number;
  diasApontados60Dias: number;
  media60DiasCorridos: number;
} {
  const hoje = new Date();
  const hojeStr = getHojeStr();
  const data60DiasAtras = new Date();
  data60DiasAtras.setDate(hoje.getDate() - 60);
  const limite60DiasStr = data60DiasAtras.toISOString().split('T')[0];

  const sacasPorDia = new Map<string, number>();

  if (apontamentos && apontamentos.length > 0) {
    apontamentos.forEach(item => {
      const qtd = Number(item.sacasProduzidas) || 0;
      if (qtd > 0 && item.data) {
        const dataStr = item.data.substring(0, 10);
        sacasPorDia.set(dataStr, (sacasPorDia.get(dataStr) || 0) + qtd);
      }
    });
  }

  // Se não houver apontamentos suficientes, complementa com producaoDia das guias
  if (sacasPorDia.size === 0 && guias && guias.length > 0) {
    for (const g of guias) {
      if (typeof g.producaoDia === 'number' && g.producaoDia > 0) {
        const dataStr = (g.dataProducao || g.dataEnvio || '').substring(0, 10);
        if (dataStr) {
          sacasPorDia.set(dataStr, (sacasPorDia.get(dataStr) || 0) + g.producaoDia);
        }
      }
    }
  }

  let totalSacas60Dias = 0;
  let diasApontados60Dias = 0;

  sacasPorDia.forEach((sacas, diaStr) => {
    if (diaStr >= limite60DiasStr && diaStr <= hojeStr) {
      totalSacas60Dias += sacas;
      diasApontados60Dias++;
    }
  });

  if (diasApontados60Dias > 0) {
    const media60Dias = Math.round(totalSacas60Dias / diasApontados60Dias);
    const media60DiasCorridos = Math.round(totalSacas60Dias / 60);
    return {
      media60Dias,
      totalSacas60Dias,
      diasApontados60Dias,
      media60DiasCorridos
    };
  }

  // Se os dados estiverem em datas anteriores (ex: dados históricos importados)
  if (sacasPorDia.size > 0) {
    const datasOrdenadas = Array.from(sacasPorDia.keys()).sort().reverse();
    const dataMaisRecente = datasOrdenadas[0];
    const dRecente = new Date(`${dataMaisRecente}T12:00:00`);
    const dRecenteMenos60 = new Date(dRecente);
    dRecenteMenos60.setDate(dRecente.getDate() - 60);
    const limiteRecenteStr = dRecenteMenos60.toISOString().split('T')[0];

    let totalRecente = 0;
    let diasRecentes = 0;
    sacasPorDia.forEach((sacas, diaStr) => {
      if (diaStr >= limiteRecenteStr && diaStr <= dataMaisRecente) {
        totalRecente += sacas;
        diasRecentes++;
      }
    });

    if (diasRecentes > 0) {
      const media60Dias = Math.round(totalRecente / diasRecentes);
      const media60DiasCorridos = Math.round(totalRecente / 60);
      return {
        media60Dias,
        totalSacas60Dias: totalRecente,
        diasApontados60Dias: diasRecentes,
        media60DiasCorridos
      };
    }
  }

  return {
    media60Dias: fallbackNominal,
    totalSacas60Dias: fallbackNominal * 44,
    diasApontados60Dias: 44,
    media60DiasCorridos: Math.round(fallbackNominal * 44 / 60)
  };
}

/**
 * Calcula o Total de Sacas na Fila Atual
 * Regra: soma de sacas com Status = "Pendente" + "Em execução"
 */
export function calcularFilaAtualSacas(guias: GuiaRebeneficio[]): number {
  return guias
    .filter(g => g.status === 'Pendente' || g.status === 'Em execução')
    .reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
}

/**
 * Retorna as guias ativas ordenadas por prioridade na fila (Data de envio mais antiga primeiro)
 */
export function obterGuiasOrdenadasNaFila(guias: GuiaRebeneficio[]): GuiaRebeneficio[] {
  return guias
    .filter(g => g.status === 'Pendente' || g.status === 'Em execução')
    .sort((a, b) => {
      // 1º: Em execução vem antes de Pendente
      if (a.status === 'Em execução' && b.status !== 'Em execução') return -1;
      if (b.status === 'Em execução' && a.status !== 'Em execução') return 1;

      // 2º: Data de Envio mais antiga tem prioridade na fila
      const dateA = new Date(a.dataEnvio || '2099-12-31').getTime();
      const dateB = new Date(b.dataEnvio || '2099-12-31').getTime();
      if (dateA !== dateB) return dateA - dateB;

      // 3º: Desempate por número da guia
      return a.numeroGuia.localeCompare(b.numeroGuia);
    });
}

/**
 * SIMULADOR 1 — Novo Cliente / Novo Volume
 * Input: Quantidade de Sacas a Enviar
 * Regras:
 * - Data Disponível para Iniciar → hoje + (fila atual ÷ produção média)
 * - Dias Estimados de Processamento dessa guia → sacas novas ÷ produção média
 * - Data Estimada de Término → hoje + ((fila atual + sacas novas) ÷ produção média)
 */
export function calcularSimuladorNovoCliente(
  sacasNovas: number,
  guias: GuiaRebeneficio[],
  producaoMediaPersonalizada?: number
): SimuladorNovoClienteResultado {
  const producaoMedia = producaoMediaPersonalizada && producaoMediaPersonalizada > 0
    ? producaoMediaPersonalizada
    : calcularMediaProducaoDiaria(guias);

  const filaAtualSacas = calcularFilaAtualSacas(guias);
  const hoje = getHojeStr();

  if (producaoMedia <= 0 || sacasNovas <= 0) {
    return {
      sacasNovas,
      producaoMedia: Math.max(1, producaoMedia),
      filaAtualSacas,
      diasAguardandoInicio: 0,
      dataDisponivelInicio: hoje,
      diasProcessamento: 0,
      dataEstimadaTermino: hoje
    };
  }

  // Dias até zerar a fila atual antes de iniciar o novo cliente
  const diasAguardandoInicio = filaAtualSacas / producaoMedia;
  const dataDisponivelInicio = somarDias(hoje, diasAguardandoInicio);

  // Dias de maquinação do novo volume
  const diasProcessamento = sacasNovas / producaoMedia;

  // Data final estimada de entrega
  const diasTotais = diasAguardandoInicio + diasProcessamento;
  const dataEstimadaTermino = somarDias(hoje, diasTotais);

  return {
    sacasNovas,
    producaoMedia,
    filaAtualSacas,
    diasAguardandoInicio: Math.round(diasAguardandoInicio * 10) / 10,
    dataDisponivelInicio,
    diasProcessamento: Math.round(diasProcessamento * 10) / 10,
    dataEstimadaTermino
  };
}

/**
 * SIMULADOR 2 — Consulta de Guia na Fila
 * Input: Número da Guia
 * Regras:
 * - Traz: Depositante, Quantidade de Sacas, Status Atual, Data de Envio
 * - Sacas na Frente na Fila → soma de sacas de guias enviadas antes (com Status Pendente/Em execução)
 * - Data Estimada de Término dessa guia → hoje + ((sacas na frente + sacas da guia) ÷ produção média)
 */
export function calcularSimuladorConsultaGuia(
  termoBuscaGuia: string,
  guias: GuiaRebeneficio[],
  producaoMediaPersonalizada?: number
): SimuladorConsultaGuiaResultado | null {
  if (!termoBuscaGuia || !termoBuscaGuia.trim()) return null;

  const termo = termoBuscaGuia.trim().toLowerCase();
  const guia = guias.find(g => 
    g.numeroGuia.trim().toLowerCase() === termo || 
    g.id === termo ||
    g.numeroGuia.trim().toLowerCase().includes(termo)
  );

  if (!guia) return null;

  const producaoMedia = producaoMediaPersonalizada && producaoMediaPersonalizada > 0
    ? producaoMediaPersonalizada
    : calcularMediaProducaoDiaria(guias);

  const hoje = getHojeStr();
  const filaOrdenada = obterGuiasOrdenadasNaFila(guias);

  // Se a guia já estiver concluída
  if (guia.status === 'Concluído') {
    return {
      guia,
      posicaoFila: 0,
      totalGuiasNaFila: filaOrdenada.length,
      sacasNaFrente: 0,
      sacasDaGuia: Number(guia.quantidadeSacas) || 0,
      diasAteInicio: 0,
      diasProcessamento: 0,
      diasTotais: 0,
      dataEstimadaTermino: guia.previsaoTermino || guia.dataEnvio || hoje
    };
  }

  // Encontra a posição da guia na fila ativa ordenada
  const indexNaFila = filaOrdenada.findIndex(g => g.id === guia.id);
  const posicaoFila = indexNaFila >= 0 ? indexNaFila + 1 : 1;

  // Soma de sacas que estão na frente desta guia
  let sacasNaFrente = 0;
  if (indexNaFila > 0) {
    for (let i = 0; i < indexNaFila; i++) {
      sacasNaFrente += Number(filaOrdenada[i].quantidadeSacas) || 0;
    }
  }

  const sacasDaGuia = Number(guia.quantidadeSacas) || 0;
  const safeProdMedia = Math.max(1, producaoMedia);

  const diasAteInicio = sacasNaFrente / safeProdMedia;
  const diasProcessamento = sacasDaGuia / safeProdMedia;
  const diasTotais = (sacasNaFrente + sacasDaGuia) / safeProdMedia;
  const dataEstimadaTermino = somarDias(hoje, diasTotais);

  return {
    guia,
    posicaoFila,
    totalGuiasNaFila: filaOrdenada.length,
    sacasNaFrente,
    sacasDaGuia,
    diasAteInicio: Math.round(diasAteInicio * 10) / 10,
    diasProcessamento: Math.round(diasProcessamento * 10) / 10,
    diasTotais: Math.round(diasTotais * 10) / 10,
    dataEstimadaTermino
  };
}

/**
 * Calcula a Previsão Estimada de Término de uma Guia baseada na sua posição na fila
 * ou na quantidade de sacas e média de produção diária (com inteligência automática).
 */
export function calcularPrevisaoTerminoAutomatica(
  guia: { quantidadeSacas: number; dataInicioProcessamento?: string; ordem?: number; status?: string; id?: string },
  guias: GuiaRebeneficio[],
  mediaProducaoDiaria: number = 800
): string {
  const hoje = getHojeStr();
  const safeMedia = mediaProducaoDiaria > 0 ? mediaProducaoDiaria : 800;
  const qtdSacas = Number(guia.quantidadeSacas) || 0;

  // Se já estiver em execução: data de início ou hoje + dias para processar a quantidade
  if (guia.status === 'Em execução') {
    const dataInicio = guia.dataInicioProcessamento || hoje;
    const dias = Math.max(1, Math.ceil(qtdSacas / safeMedia));
    return somarDias(dataInicio, dias);
  }

  // Se estiver pendente: usa a fila ativa para prever término exato
  const filaOrdenada = obterGuiasOrdenadasNaFila(guias);
  const indexNaFila = guia.id ? filaOrdenada.findIndex(g => g.id === guia.id) : -1;

  let sacasNaFrente = 0;
  if (indexNaFila > 0) {
    for (let i = 0; i < indexNaFila; i++) {
      sacasNaFrente += Number(filaOrdenada[i].quantidadeSacas) || 0;
    }
  } else if (indexNaFila === -1) {
    // Se for guia nova (ainda não inserida na fila), entra no final da fila
    sacasNaFrente = calcularFilaAtualSacas(guias);
  }

  const diasTotais = Math.max(1, Math.ceil((sacasNaFrente + qtdSacas) / safeMedia));
  return somarDias(hoje, diasTotais);
}

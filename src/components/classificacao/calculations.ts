import { GuiaRebeneficio, SimuladorNovoClienteResultado, SimuladorConsultaGuiaResultado } from './types';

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

/**
 * Calcula a Média de Produção Diária (últimos 30 dias)
 * Regra da planilha: soma de "Produção do dia" nos últimos 30 dias ÷ 30
 */
export function calcularMediaProducaoDiaria(
  guias: GuiaRebeneficio[], 
  fallbackProducaoNominal: number = 800
): number {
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

  // Se houver produção lançada nos últimos 30 dias:
  // Aplicamos a fórmula oficial: soma ÷ 30 dias
  if (somaProducaoUltimos30Dias > 0) {
    const mediaCalculada = Math.round(somaProducaoUltimos30Dias / 30);
    // Se a média calculada por 30 for muito baixa porque tem poucos dias lançados,
    // garantimos no mínimo a média dos dias efetivos trabalhados
    const mediaDiasTrabalhados = countDiasComApontamento > 0 
      ? Math.round(somaProducaoUltimos30Dias / countDiasComApontamento) 
      : mediaCalculada;
    return Math.max(mediaCalculada, mediaDiasTrabalhados);
  }

  // Fallback seguro enquanto não houver lançamentos de produção nos últimos 30 dias
  return fallbackProducaoNominal;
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

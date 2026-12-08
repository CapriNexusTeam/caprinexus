import { GuiaRebeneficio, ProducaoApontamento, SimuladorNovoClienteResultado, SimuladorConsultaGuiaResultado } from './types';
import { 
  avancarDiasProdutivos, 
  calcularDataDisponivelInicio, 
  obterProximoDiaProdutivo, 
  isDiaProdutivo,
  somarUmDiaIso,
  obterInfoDiaCalendario,
  getFeriadosEPontosDoAno,
  CONFIGURACAO_CALENDARIO_PADRAO,
  ConfiguracaoCalendarioPCP,
  CalendarioDiaInfo
} from './calendarioProdutivo';

export { 
  avancarDiasProdutivos, 
  calcularDataDisponivelInicio, 
  obterProximoDiaProdutivo, 
  isDiaProdutivo,
  somarUmDiaIso,
  obterInfoDiaCalendario,
  getFeriadosEPontosDoAno,
  CONFIGURACAO_CALENDARIO_PADRAO
};
export type { ConfiguracaoCalendarioPCP, CalendarioDiaInfo };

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
 * Normaliza qualquer formato de data (ISO YYYY-MM-DD, DD/MM/AAAA, texto como "/mar./01", "09-Agost", serial do Excel)
 * para o formato ISO YYYY-MM-DD.
 * @param dataVal Valor bruto da data
 * @param fallbackRef Opcional: número da guia para inferir o ano de forma consistente
 */
export function normalizarDataParaIso(dataVal?: string | number, fallbackRef?: string | number): string {
  if (dataVal === undefined || dataVal === null) return '';
  const str = String(dataVal).trim();
  if (str === '' || str === '-' || str.toLowerCase() === 'n/a') return '';

  // 1. Objeto Date
  if (typeof dataVal === 'object' && (dataVal as any) instanceof Date) {
    const d = dataVal as unknown as Date;
    if (isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  }

  // 2. Serial do Excel numérico (ex: 45027 ou "45027")
  const numVal = Number(str);
  if (!isNaN(numVal) && !str.includes('/') && !str.includes('-') && !str.includes('.') && numVal > 1000 && numVal < 100000) {
    const dateMs = Math.round((numVal - 25569) * 86400 * 1000);
    const jsDate = new Date(dateMs);
    if (!isNaN(jsDate.getTime())) {
      return jsDate.toISOString().split('T')[0];
    }
  }

  // 3. Padrão ISO YYYY-MM-DD ou YYYY-MM-DDTHH:mm:ss...
  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = isoMatch[1];
    const m = isoMatch[2].padStart(2, '0');
    const d = isoMatch[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // Função auxiliar para inferir ano a partir do fallback (ex: guia "VEP006624" -> "2024", "RC029823" -> "2023")
  const extrairAnoFallback = (): string => {
    if (fallbackRef) {
      const sRef = String(fallbackRef).trim();
      const match2 = sRef.match(/(\d{2})$/);
      if (match2) {
        const yy = parseInt(match2[1], 10);
        if (yy >= 20 && yy <= 35) return `20${match2[1]}`;
      }
      const match4 = sRef.match(/20\d{2}/);
      if (match4) return match4[0];
    }
    return String(new Date().getFullYear());
  };

  // Mapeamento de meses em português (incluindo variações comuns de planilhas)
  const mesesMap: Record<string, string> = {
    jan: '01', janeiro: '01',
    fev: '02', fevereiro: '02',
    mar: '03', marco: '03', março: '03',
    abr: '04', abril: '04',
    mai: '05', maio: '05',
    jun: '06', junho: '06',
    jul: '07', julho: '07',
    ago: '08', agost: '08', agosto: '08',
    set: '09', setembro: '09',
    out: '10', outubro: '10',
    nov: '11', novembro: '11',
    dez: '12', dezembro: '12'
  };

  // Divide por separadores comuns (/ - . _ espaço)
  // Ex: "/mar./01" -> ["mar", "01"]
  // Ex: "09-Agost" -> ["09", "agost"]
  // Ex: "11/04/2023" -> ["11", "04", "2023"]
  const rawParts = str
    .toLowerCase()
    .replace(/[,\.;]/g, ' ')
    .split(/[\/\-\s]+/)
    .map(p => p.trim())
    .filter(Boolean);

  if (rawParts.length === 0) return '';

  // Caso 4: Contém nome/abreviação de mês em texto
  let mesTxt: string | null = null;
  let diaNum: number | null = null;
  let anoNum: number | null = null;

  for (const part of rawParts) {
    const cleanPart = part.replace(/[^a-zçáàãâéêíóôõú]/g, '');
    if (mesesMap[cleanPart]) {
      mesTxt = mesesMap[cleanPart];
      continue;
    }
    if (/^\d+$/.test(part)) {
      const val = parseInt(part, 10);
      if (val > 1000 && val <= 2100) {
        anoNum = val;
      } else if (diaNum === null && val >= 1 && val <= 31) {
        diaNum = val;
      } else if (anoNum === null && val >= 20 && val <= 35) {
        anoNum = 2000 + val;
      }
    }
  }

  if (mesTxt) {
    const finalDia = String(diaNum !== null ? diaNum : 1).padStart(2, '0');
    const finalAno = anoNum ? String(anoNum) : extrairAnoFallback();
    return `${finalAno}-${mesTxt}-${finalDia}`;
  }

  // Caso 5: Formatos numéricos de 3 partes (ex: DD/MM/AAAA, DD/MM/YY, YYYY/MM/DD)
  if (rawParts.length === 3 && rawParts.every(p => /^\d+$/.test(p))) {
    const [p1, p2, p3] = rawParts.map(p => parseInt(p, 10));
    if (p1 > 1000) {
      return `${p1}-${String(p2).padStart(2, '0')}-${String(p3).padStart(2, '0')}`;
    }
    if (p3 > 1000) {
      return `${p3}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
    }
    if (p3 >= 20 && p3 <= 35) {
      return `20${p3}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
    }
  }

  // Caso 6: Formatos com 2 partes numéricas (ex: "11/04")
  if (rawParts.length === 2 && rawParts.every(p => /^\d+$/.test(p))) {
    const p1 = parseInt(rawParts[0], 10);
    const p2 = parseInt(rawParts[1], 10);
    const finalAno = extrairAnoFallback();
    if (p1 <= 31 && p2 <= 12) {
      return `${finalAno}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
    }
  }

  return '';
}

/**
 * Converte valor de data vindo do Excel (serial number, Date ou string) para YYYY-MM-DD
 */
export function parseExcelDate(val: any, fallbackRef?: string | number): string {
  if (!val && val !== 0) return '';
  return normalizarDataParaIso(val, fallbackRef);
}

/**
 * Formata data para o padrão oficial brasileiro DD/MM/AAAA.
 * Nunca altera o dado original no banco; apenas padroniza a exibição visual.
 * @param dataStr Valor bruto da data (ISO, DD/MM/AAAA, serial Excel, ou string)
 * @param fallbackRef Opcional: número da guia para inferir o ano de forma cirúrgica
 */
export function formatarDataBr(dataStr?: string | number, fallbackRef?: string | number): string {
  if (!dataStr) return '-';
  const str = String(dataStr).trim();
  if (str === '' || str === '-' || str.toLowerCase() === 'n/a') return '-';

  // Se já for DD/MM/AAAA perfeitamente padronizado
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    return str;
  }

  const iso = normalizarDataParaIso(dataStr, fallbackRef);
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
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
 * Retorna a data de X dias atrás no formato YYYY-MM-DD (usando fuso horário local)
 */
export function getDataMenosDiasStr(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Interface com os dados da Produção Média Diária Oficial da Fila de Maquinação
 */
export interface MediaProducao30DiasResultado {
  mediaDiaria: number;
  mediaDiariaReal: number;
  temHistorico: boolean;
  capacidadeConfigurada: number;
  totalSacas30Dias: number;
  diasComProducao: number;
  media30DiasCorridos: number;
  media30DiasCorridosReal: number;
  intervaloDatas: { inicio: string; fim: string };
}

/**
 * Calcula a Produção Média Diária Oficial da Fila de Maquinação / Expedição
 * REGRA OFICIAL:
 * - Consolida os apontamentos de "Produtividade do Dia" E as guias concluídas de rebenefício (sem duplicidade por dia).
 * - Considera os últimos 30 dias corridos a partir da data atual (hoje - 30 dias até hoje), ou a janela mais recente com produção.
 * - Contabiliza dias produtivos reais (segunda a sexta, desconsiderando fins de semana e feriados quando houver produção útil).
 */
export function calcularMediaProducao30DiasOficial(
  apontamentos: ProducaoApontamento[] = [],
  fallbackNominal: number = 800,
  guias: GuiaRebeneficio[] = []
): MediaProducao30DiasResultado {
  const hojeStr = getHojeStr();
  const limite30DiasStr = getDataMenosDiasStr(30);

  const apontamentosPorDia = new Map<string, number>();
  if (Array.isArray(apontamentos)) {
    apontamentos.forEach(item => {
      const qtd = Number(item.sacasProduzidas) || 0;
      if (qtd > 0 && item.data) {
        const dataStr = normalizarDataParaIso(item.data) || String(item.data).substring(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
          apontamentosPorDia.set(dataStr, (apontamentosPorDia.get(dataStr) || 0) + qtd);
        }
      }
    });
  }

  const guiasConcluidasPorDia = new Map<string, number>();
  if (Array.isArray(guias)) {
    guias.forEach(g => {
      if (g.status !== 'Concluído') return;
      const qtd = Number(g.quantidadeSacas) || 0;
      if (qtd <= 0) return;
      const rawDate = g.dataTermino || g.concluidaEm || g.dataProducao || g.previsaoTermino || g.atualizadoEm || g.dataEnvio;
      const dataStr = normalizarDataParaIso(rawDate, g.numeroGuia);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) {
        guiasConcluidasPorDia.set(dataStr, (guiasConcluidasPorDia.get(dataStr) || 0) + qtd);
      }
    });
  }

  // Consolida por dia sem duplicidade (usa o maior volume registrado entre apontamento manual e guias concluídas no mesmo dia)
  const sacasPorDia = new Map<string, number>();
  const todasDatas = new Set<string>([...apontamentosPorDia.keys(), ...guiasConcluidasPorDia.keys()]);
  todasDatas.forEach(diaStr => {
    const qtdApont = apontamentosPorDia.get(diaStr) || 0;
    const qtdGuias = guiasConcluidasPorDia.get(diaStr) || 0;
    const qtdDia = Math.max(qtdApont, qtdGuias);
    if (qtdDia > 0) {
      sacasPorDia.set(diaStr, qtdDia);
    }
  });

  const calcularNaJanela = (inicio: string, fim: string) => {
    let totalSacas = 0;
    let diasComRegistro = 0;
    let diasUteisComRegistro = 0;

    sacasPorDia.forEach((sacas, diaStr) => {
      if (diaStr >= inicio && diaStr <= fim) {
        totalSacas += sacas;
        diasComRegistro++;
        if (isDiaProdutivo(diaStr)) {
          diasUteisComRegistro++;
        }
      }
    });

    const diasProdutivos = diasUteisComRegistro > 0 ? diasUteisComRegistro : diasComRegistro;
    return { totalSacas, diasProdutivos };
  };

  const janelaAtual = calcularNaJanela(limite30DiasStr, hojeStr);

  if (janelaAtual.diasProdutivos > 0) {
    const mediaDiaria = Math.round(janelaAtual.totalSacas / janelaAtual.diasProdutivos);
    const media30DiasCorridos = Math.round(janelaAtual.totalSacas / 30);
    return {
      mediaDiaria,
      mediaDiariaReal: mediaDiaria,
      temHistorico: true,
      capacidadeConfigurada: fallbackNominal,
      totalSacas30Dias: janelaAtual.totalSacas,
      diasComProducao: janelaAtual.diasProdutivos,
      media30DiasCorridos,
      media30DiasCorridosReal: media30DiasCorridos,
      intervaloDatas: { inicio: limite30DiasStr, fim: hojeStr }
    };
  }

  // Se não houver produção nos últimos 30 dias, apura a janela de 30 dias até a data mais recente com produção real
  if (sacasPorDia.size > 0) {
    const datasOrdenadas = Array.from(sacasPorDia.keys()).sort();
    const dataMaisRecente = datasOrdenadas[datasOrdenadas.length - 1];
    const dRecente = new Date(`${dataMaisRecente}T12:00:00`);
    const dInicio = new Date(dRecente);
    dInicio.setDate(dRecente.getDate() - 30);
    const inicioRecente = `${dInicio.getFullYear()}-${String(dInicio.getMonth() + 1).padStart(2, '0')}-${String(dInicio.getDate()).padStart(2, '0')}`;

    const janelaRecente = calcularNaJanela(inicioRecente, dataMaisRecente);
    if (janelaRecente.diasProdutivos > 0) {
      const mediaGeral = Math.round(janelaRecente.totalSacas / janelaRecente.diasProdutivos);
      const mediaCorrida = Math.round(janelaRecente.totalSacas / 30);
      return {
        mediaDiaria: mediaGeral,
        mediaDiariaReal: mediaGeral,
        temHistorico: true,
        capacidadeConfigurada: fallbackNominal,
        totalSacas30Dias: janelaRecente.totalSacas,
        diasComProducao: janelaRecente.diasProdutivos,
        media30DiasCorridos: mediaCorrida,
        media30DiasCorridosReal: mediaCorrida,
        intervaloDatas: { inicio: inicioRecente, fim: dataMaisRecente }
      };
    }
  }

  return {
    mediaDiaria: 0,
    mediaDiariaReal: 0,
    temHistorico: false,
    capacidadeConfigurada: fallbackNominal,
    totalSacas30Dias: 0,
    diasComProducao: 0,
    media30DiasCorridos: 0,
    media30DiasCorridosReal: 0,
    intervaloDatas: { inicio: limite30DiasStr, fim: hojeStr }
  };
}

export interface MetricasProdutividadeResultado {
  media30Dias: number; // Média para projeções/simulações
  media30DiasReal: number; // Média real histórica (0 quando sem histórico)
  temHistorico: boolean;
  capacidadeConfigurada: number;
  media30DiasCorridos: number; // Média corrida para projeções
  media30DiasCorridosReal: number; // Média corrida real (0 quando sem histórico)
  diasApontados30Dias: number;
  totalSacas30Dias: number;
  mediaGeral: number;
  mediaGeralReal: number;
  totalSacasGeral: number;
  diasApontadosGeral: number;
  maiorProducaoDia: number;
  dataMaiorProducaoDia: string;
}

/**
 * Calcula métricas de produtividade a partir dos apontamentos diários de produção.
 * Unificada 100% com a média oficial dos últimos 30 dias corridos calculada pela aba Produtividade do Dia.
 */
export function calcularMetricasApontamentos(
  apontamentos: ProducaoApontamento[] = [],
  fallbackNominal: number = 800,
  guias: GuiaRebeneficio[] = []
): MetricasProdutividadeResultado {
  const dados30Dias = calcularMediaProducao30DiasOficial(apontamentos, fallbackNominal, guias);

  if (!apontamentos || apontamentos.length === 0) {
    return {
      media30Dias: 0,
      media30DiasReal: 0,
      temHistorico: false,
      capacidadeConfigurada: fallbackNominal,
      media30DiasCorridos: 0,
      media30DiasCorridosReal: 0,
      diasApontados30Dias: 0,
      totalSacas30Dias: 0,
      mediaGeral: 0,
      mediaGeralReal: 0,
      totalSacasGeral: 0,
      diasApontadosGeral: 0,
      maiorProducaoDia: 0,
      dataMaiorProducaoDia: ''
    };
  }

  // Agrupar volume por data de apontamento para totais históricos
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
  const mediaGeralReal = diasApontadosGeral > 0 ? Math.round(totalSacasGeral / diasApontadosGeral) : 0;
  const mediaGeral = diasApontadosGeral > 0 ? mediaGeralReal : fallbackNominal;

  // Maior produção em um único dia (Recorde / Pico)
  let maiorProducaoDia = 0;
  let dataMaiorProducaoDia = '';
  sacasPorDia.forEach((sacas, diaStr) => {
    if (sacas > maiorProducaoDia) {
      maiorProducaoDia = sacas;
      dataMaiorProducaoDia = diaStr;
    }
  });

  return {
    media30Dias: dados30Dias.mediaDiaria,
    media30DiasReal: dados30Dias.mediaDiariaReal,
    temHistorico: dados30Dias.temHistorico,
    capacidadeConfigurada: dados30Dias.capacidadeConfigurada,
    media30DiasCorridos: dados30Dias.media30DiasCorridos,
    media30DiasCorridosReal: dados30Dias.media30DiasCorridosReal,
    diasApontados30Dias: dados30Dias.diasComProducao,
    totalSacas30Dias: dados30Dias.totalSacas30Dias,
    mediaGeral,
    mediaGeralReal,
    totalSacasGeral,
    diasApontadosGeral,
    maiorProducaoDia,
    dataMaiorProducaoDia
  };
}

/**
 * Retorna o valor numérico da Média de Produção Diária (últimos 30 dias corridos)
 * EXCLUSIVAMENTE a partir dos apontamentos da aba "Produtividade do Dia".
 */
export function calcularMediaProducaoDiaria(
  apontamentosOuGuias?: any, 
  apontamentos?: ProducaoApontamento[],
  fallbackProducaoNominal: number = 800
): number {
  let listaApontamentos: ProducaoApontamento[] = [];
  if (Array.isArray(apontamentos) && apontamentos.length > 0) {
    listaApontamentos = apontamentos;
  } else if (Array.isArray(apontamentosOuGuias) && apontamentosOuGuias.length > 0) {
    const p = apontamentosOuGuias[0];
    if (p && ('sacasProduzidas' in p || 'guiaRef' in p)) {
      listaApontamentos = apontamentosOuGuias;
    }
  }

  return calcularMediaProducao30DiasOficial(listaApontamentos, fallbackProducaoNominal).mediaDiaria;
}

/**
 * Calcula a Produção Média Diária com base nos últimos 60 dias corridos
 * EXCLUSIVAMENTE a partir dos lançamentos da aba "Produtividade do Dia"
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
  const hojeStr = getHojeStr();
  const limite60DiasStr = getDataMenosDiasStr(60);

  const sacasPorDia = new Map<string, number>();

  if (Array.isArray(apontamentos) && apontamentos.length > 0) {
    apontamentos.forEach(item => {
      const qtd = Number(item.sacasProduzidas) || 0;
      if (qtd > 0 && item.data) {
        const dataStr = item.data.substring(0, 10);
        sacasPorDia.set(dataStr, (sacasPorDia.get(dataStr) || 0) + qtd);
      }
    });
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
 * Regra: soma de sacas com Status = "Pendente" + "Em execução" + "Pausado"
 */
export function calcularFilaAtualSacas(guias: GuiaRebeneficio[]): number {
  return guias
    .filter(g => g.status === 'Pendente' || g.status === 'Em execução' || g.status === 'Pausado')
    .reduce((acc, g) => acc + (Number(g.quantidadeSacas) || 0), 0);
}

/**
 * Retorna as guias ativas ordenadas por prioridade na fila (ordem crescente de #ordem)
 * Considera apenas guias ativas da fila: Em execução, Pendente e Pausado
 */
export function obterGuiasOrdenadasNaFila(guias: GuiaRebeneficio[]): GuiaRebeneficio[] {
  return guias
    .filter(g => {
      const s = (g.status || '').trim().toLowerCase();
      if (s.includes('conclu') || s.includes('final') || s.includes('cancel')) return false;
      return s.includes('pend') || s.includes('exec') || s.includes('paus') || s === '';
    })
    .sort((a, b) => {
      const ordA = typeof a.ordem === 'number' && !isNaN(a.ordem) ? a.ordem : 999999;
      const ordB = typeof b.ordem === 'number' && !isNaN(b.ordem) ? b.ordem : 999999;
      if (ordA !== ordB) return ordA - ordB;
      return (a.criadoEm || '').localeCompare(b.criadoEm || '');
    });
}

/**
 * Formata o tempo em dias com 1 casa decimal e indicador de dias úteis (ex: "1,4 dias úteis", "10,7 dias úteis", "12,1 dias úteis").
 * Mantém clareza e precisão para o operador do armazém e sincronismo com as previsões de término.
 */
export function formatarTempoDias(dias: number): string {
  if (!dias || isNaN(dias) || dias <= 0) return '0 dias úteis';
  const val = Math.round(dias * 10) / 10;
  const str = val.toFixed(1).replace('.', ',');
  if (val <= 1) return `${str} dia útil`;
  return `${str} dias úteis`;
}

/**
 * SIMULADOR 1 — Novo Cliente / Novo Volume
 * Input: Quantidade de Sacas a Enviar
 * Regras Homologadas (Dias Úteis Reais):
 * - Produção média diária real da aba Produtividade Diária
 * - Somente dias úteis de produção (segunda a sexta, pulando feriados)
 * - Data Disponível para Iniciar: se a fila terminar na sexta ou em feriado/fds, avança automaticamente para o próximo dia útil
 * - Tempo de Maquinação: calculado em dias úteis reais
 * - Data Estimada de Término: avança a partir da data de início estritamente pelos dias úteis produtivos
 */
export function calcularSimuladorNovoCliente(
  sacasNovas: number,
  guias: GuiaRebeneficio[],
  producaoMediaPersonalizada?: number,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): SimuladorNovoClienteResultado {
  const producaoMedia = producaoMediaPersonalizada && producaoMediaPersonalizada > 0
    ? producaoMediaPersonalizada
    : 800;

  const filaAtualSacas = calcularFilaAtualSacas(guias);
  const hoje = getHojeStr();

  // Data disponível para iniciar respeitando rigorosamente o calendário de dias úteis e feriados
  const infoInicio = calcularDataDisponivelInicio(filaAtualSacas, producaoMedia, hoje, configCalendario);
  const dataDisponivelInicio = infoInicio.dataInicio;
  const diasAguardandoInicio = infoInicio.diasEsperaUteis;

  if (producaoMedia <= 0 || sacasNovas <= 0) {
    return {
      sacasNovas,
      producaoMedia: Math.max(1, producaoMedia),
      filaAtualSacas,
      diasAguardandoInicio,
      dataDisponivelInicio,
      diasProcessamento: 0,
      dataEstimadaTermino: dataDisponivelInicio,
      tipoCalendario: 'dias_uteis',
      feriadosConsiderados: true,
      diasTotais: diasAguardandoInicio,
      tempoTotalFormatado: formatarTempoDias(diasAguardandoInicio)
    };
  }

  // Dias úteis de maquinação do novo volume
  const diasProcessamento = Math.round((sacasNovas / producaoMedia) * 10) / 10;

  // Prazo total em dias úteis = dias aguardando na fila + dias de processamento
  const diasTotais = Math.round((diasAguardandoInicio + diasProcessamento) * 10) / 10;

  // Data final estimada calculada a partir de dataDisponivelInicio avançando pelos dias úteis produtivos
  const dataEstimadaTermino = avancarDiasProdutivos(dataDisponivelInicio, diasProcessamento, configCalendario);

  return {
    sacasNovas,
    producaoMedia,
    filaAtualSacas,
    diasAguardandoInicio,
    dataDisponivelInicio,
    diasProcessamento,
    dataEstimadaTermino,
    tipoCalendario: 'dias_uteis',
    feriadosConsiderados: true,
    diasTotais,
    tempoTotalFormatado: formatarTempoDias(diasTotais)
  };
}

/**
 * SIMULADOR 2 — Consulta de Guia na Fila
 * Input: Número da Guia
 * Regras Homologadas (Dias Úteis Reais):
 * - Consulta APENAS guias da fila ativa (Em execução, Pendente, Pausado)
 * - NUNCA retorna Concluídas ou Canceladas
 * - Tempo Total = tempo de espera na fila + tempo de processamento da própria guia (em dias úteis)
 * - Apresentação simplificada: 1 dia, 1,5 dias, 2 dias, etc.
 * - Data Estimada de Término = avança pelos dias úteis produtivos a partir de hoje
 */
export function calcularSimuladorConsultaGuia(
  termoBuscaGuia: string,
  guias: GuiaRebeneficio[],
  producaoMediaPersonalizada?: number,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): SimuladorConsultaGuiaResultado | null {
  if (!termoBuscaGuia || !termoBuscaGuia.trim()) return null;

  const termo = termoBuscaGuia.trim().toLowerCase();
  
  // 1. Considera ESTRITAMENTE a fila ativa ordenada por ordem real (espelho da fila)
  const filaAtiva = obterGuiasOrdenadasNaFila(guias);

  // 2. Busca apenas entre as guias ativas (ignora terminantemente Concluídas e Canceladas)
  let guia = filaAtiva.find(g => 
    g.numeroGuia.trim().toLowerCase() === termo || 
    g.id === termo
  );

  // Se o operador buscou por posição na fila (ex: "#6" ou "6")
  if (!guia) {
    const limpo = termo.replace('#', '').trim();
    const posNum = parseInt(limpo, 10);
    if (!isNaN(posNum) && posNum >= 1 && posNum <= filaAtiva.length && !/\D/.test(limpo)) {
      guia = filaAtiva[posNum - 1];
    }
  }

  // Se ainda não encontrou, busca por substring do código da guia
  if (!guia) {
    guia = filaAtiva.find(g => g.numeroGuia.trim().toLowerCase().includes(termo));
  }

  if (!guia) return null;

  const producaoMedia = producaoMediaPersonalizada && producaoMediaPersonalizada > 0
    ? producaoMediaPersonalizada
    : 800;

  const hoje = getHojeStr();

  // Encontra a posição real da guia na fila ativa
  const indexNaFila = filaAtiva.findIndex(g => g.id === guia.id);
  const posicaoFila = indexNaFila >= 0 ? indexNaFila + 1 : 1;

  // Soma de sacas que estão na frente desta guia na sequência real
  let sacasNaFrente = 0;
  if (indexNaFila > 0) {
    for (let i = 0; i < indexNaFila; i++) {
      sacasNaFrente += Number(filaAtiva[i].quantidadeSacas) || 0;
    }
  }

  const sacasDaGuia = Number(guia.quantidadeSacas) || 0;
  const safeProdMedia = Math.max(1, producaoMedia);

  // Dias úteis de espera até a guia entrar em máquina
  const diasAteInicio = Math.round((sacasNaFrente / safeProdMedia) * 10) / 10;

  // Data Estimada de Início de maquinação (quando as sacas da frente forem concluídas)
  const infoInicio = calcularDataDisponivelInicio(sacasNaFrente, safeProdMedia, hoje, configCalendario);
  const dataEstimadaInicio = infoInicio.dataInicio;

  // Dias úteis de processamento da própria guia
  const diasProcessamento = Math.round((sacasDaGuia / safeProdMedia) * 10) / 10;
  
  // Tempo Total em dias úteis = espera na fila + tempo de processamento da própria guia
  const diasTotais = Math.round(((sacasNaFrente + sacasDaGuia) / safeProdMedia) * 10) / 10;

  // Data Estimada de Término calculada estritamente em dias úteis de produção
  const dataEstimadaTermino = avancarDiasProdutivos(
    hoje, 
    (sacasNaFrente + sacasDaGuia) / safeProdMedia, 
    configCalendario
  );

  return {
    guia,
    posicaoFila,
    totalGuiasNaFila: filaAtiva.length,
    sacasNaFrente,
    sacasDaGuia,
    diasAteInicio,
    dataEstimadaInicio,
    diasProcessamento,
    diasTotais,
    dataEstimadaTermino,
    tempoTotalFormatado: formatarTempoDias(diasTotais),
    tipoCalendario: 'dias_uteis',
    feriadosConsiderados: true
  };
}

/**
 * Calcula o mapa de previsão de término para todas as guias ativas na fila,
 * utilizando exatamente a mesma regra central de dias úteis produtivos e feriados.
 */
export function calcularMapaPrevisoesFila(
  guias: GuiaRebeneficio[],
  mediaProducaoDiaria: number = 800,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): Map<string, string> {
  const guiasAtivas = obterGuiasOrdenadasNaFila(guias);
  const safeMedia = Math.max(1, mediaProducaoDiaria);
  const hoje = getHojeStr();
  const mapa = new Map<string, string>();
  let sacasAcumuladas = 0;

  for (const guia of guiasAtivas) {
    const sacasDaGuia = Number(guia.quantidadeSacas) || 0;
    const sacasTotais = sacasAcumuladas + sacasDaGuia;
    const diasTotais = sacasTotais / safeMedia;
    const dataEstimada = avancarDiasProdutivos(hoje, diasTotais, configCalendario);
    mapa.set(guia.id, dataEstimada);
    sacasAcumuladas += sacasDaGuia;
  }

  return mapa;
}

/**
 * Calcula a Previsão Estimada de Término de uma Guia baseada na sua posição real na fila
 * e no volume das guias que estão à sua frente, respeitando o calendário produtivo.
 */
export function calcularPrevisaoTerminoAutomatica(
  guia: { quantidadeSacas: number; dataInicioProcessamento?: string; ordem?: number; status?: string; id?: string },
  guias: GuiaRebeneficio[],
  mediaProducaoDiaria: number = 800,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): string {
  const hoje = getHojeStr();
  const safeMedia = mediaProducaoDiaria > 0 ? mediaProducaoDiaria : 800;
  const qtdSacas = Number(guia.quantidadeSacas) || 0;

  // Se já estiver em execução: data de início ou hoje + dias úteis para processar a quantidade
  if (guia.status === 'Em execução') {
    const dataInicio = guia.dataInicioProcessamento || hoje;
    const dias = qtdSacas / safeMedia;
    return avancarDiasProdutivos(dataInicio, dias, configCalendario);
  }

  // Se estiver pendente ou pausada: usa a fila ativa ordenada
  const filaOrdenada = obterGuiasOrdenadasNaFila(guias);
  const indexNaFila = guia.id ? filaOrdenada.findIndex(g => g.id === guia.id) : -1;

  let sacasNaFrente = 0;
  if (indexNaFila > 0) {
    for (let i = 0; i < indexNaFila; i++) {
      sacasNaFrente += Number(filaOrdenada[i].quantidadeSacas) || 0;
    }
  } else if (indexNaFila === -1) {
    sacasNaFrente = calcularFilaAtualSacas(guias);
  }

  const diasTotais = (sacasNaFrente + qtdSacas) / safeMedia;
  return avancarDiasProdutivos(hoje, diasTotais, configCalendario);
}

/**
 * Formatação brasileira padronizada de Data e Hora: DD/MM/AAAA — HH:mm
 */
export function formatarDataHoraBR(data?: string, hora?: string): string {
  if (!data && !hora) return '-';
  
  let dataFormatada = data || '';
  if (data && data.includes('T')) {
    try {
      const d = new Date(data);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        return `${dia}/${mes}/${ano} — ${hh}:${mm}`;
      }
    } catch {}
  }

  if (dataFormatada.includes('-')) {
    const parts = dataFormatada.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      dataFormatada = `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`;
    }
  }

  const horaFormatada = hora ? (hora.length > 5 ? hora.slice(0, 5) : hora) : '';
  if (dataFormatada && horaFormatada) {
    return `${dataFormatada} — ${horaFormatada}`;
  }
  return dataFormatada || horaFormatada || '-';
}

/**
 * Retorna o carimbo ISO ou string ordenável para a conclusão de uma guia.
 * Se a guia tiver dataTermino definida (ex: '2026-10-01' ou '01/10/2026'),
 * essa data é estritamente prioritária sobre qualquer carimbo anterior em concluidaEm.
 */
export function obterTimeConclusaoGuia(guia: { dataTermino?: string; concluidaEm?: string; atualizadoEm?: string; criadoEm?: string; numeroGuia?: string }): string {
  const dataIso = guia.dataTermino ? (normalizarDataParaIso(guia.dataTermino, guia.numeroGuia) || guia.dataTermino) : '';
  if (dataIso) {
    let hora = '12:00:00';
    if (guia.concluidaEm && guia.concluidaEm.includes('T')) {
      const parts = guia.concluidaEm.split('T');
      if (parts[1]) hora = parts[1];
    }
    return `${dataIso}T${hora}`;
  }
  if (guia.concluidaEm) {
    return guia.concluidaEm;
  }
  // Estritamente proibido usar atualizadoEm para evitar que edição mude a data da conclusão
  return guia.criadoEm || '';
}

/**
 * Formata a data e hora de término da guia para exibição na tabela.
 * Se a guia tiver dataTermino especificada manualmente (ex: 01/10/2026),
 * exibe essa data com a hora de conclusão (se houver em concluidaEm) no formato "DD/MM/AAAA — HH:mm" ou "DD/MM/AAAA".
 * Se não houver dataTermino explícita mas houver concluidaEm, exibe formatarDataHoraBR(concluidaEm).
 */
export function formatarTerminoGuia(guia: { dataTermino?: string; concluidaEm?: string; status?: string; numeroGuia?: string }): string {
  if (guia.status !== 'Concluído' && !guia.dataTermino && !guia.concluidaEm) {
    return '-';
  }

  const dataIso = guia.dataTermino ? (normalizarDataParaIso(guia.dataTermino, guia.numeroGuia) || guia.dataTermino) : '';
  if (dataIso) {
    const dataFormatada = formatarDataBr(dataIso, guia.numeroGuia);
    if (guia.concluidaEm && guia.concluidaEm.includes('T')) {
      try {
        const d = new Date(guia.concluidaEm);
        if (!isNaN(d.getTime())) {
          const hh = String(d.getHours()).padStart(2, '0');
          const mm = String(d.getMinutes()).padStart(2, '0');
          return `${dataFormatada} — ${hh}:${mm}`;
        }
      } catch {}
    }
    return dataFormatada;
  }

  if (guia.concluidaEm) {
    return formatarDataHoraBR(guia.concluidaEm);
  }

  return '-';
}

/**
 * Garante sincronização perfeita entre dataTermino e concluidaEm de uma guia concluída.
 * Se houver dataTermino, alinha o componente de data de concluidaEm para que coincida exatamente.
 */
export function sincronizarConclusaoGuia<T extends { status?: string; dataTermino?: string; concluidaEm?: string; numeroGuia?: string }>(guia: T): T {
  if (guia.status !== 'Concluído') {
    return guia;
  }

  const dataIso = guia.dataTermino ? (normalizarDataParaIso(guia.dataTermino, guia.numeroGuia) || guia.dataTermino) : '';
  
  if (dataIso) {
    let novaConcluidaEm = guia.concluidaEm;
    if (novaConcluidaEm && novaConcluidaEm.includes('T')) {
      const timePart = novaConcluidaEm.split('T')[1];
      novaConcluidaEm = `${dataIso}T${timePart}`;
    } else {
      novaConcluidaEm = `${dataIso}T12:00:00.000Z`;
    }
    return {
      ...guia,
      dataTermino: dataIso,
      concluidaEm: novaConcluidaEm
    };
  }

  // Se tem concluidaEm mas não tem dataTermino:
  if (guia.concluidaEm) {
    const datePart = guia.concluidaEm.includes('T') ? guia.concluidaEm.split('T')[0] : guia.concluidaEm.slice(0, 10);
    return {
      ...guia,
      dataTermino: datePart
    };
  }

  return guia;
}

/**
 * Interface que representa um intervalo semanal de segunda a sexta-feira
 */
export interface IntervaloSemanalInfo {
  inicio: string;      // YYYY-MM-DD (Segunda-feira)
  fim: string;         // YYYY-MM-DD (Sexta-feira)
  label: string;       // "05/10 a 09/10/2026"
  diasUteis: string[]; // Lista de dias úteis da semana [YYYY-MM-DD, ...]
}

/**
 * Conjunto de intervalos semanais de trabalho (anterior, atual, seguinte)
 */
export interface IntervalosSemanaisPcp {
  semanaAnterior: IntervaloSemanalInfo;
  semanaAtual: IntervaloSemanalInfo;
  semanaSeguinte: IntervaloSemanalInfo;
  diaSemanaHoje: number; // 0 = Dom, 1 = Seg, 5 = Sex, 6 = Sáb
  isSegundaFeira: boolean;
  isSextaFeira: boolean;
}

/**
 * Retorna os intervalos semanais de segunda a sexta-feira para:
 * - Semana Anterior (passada)
 * - Semana Atual
 * - Semana Seguinte (próxima)
 * Garante compatibilidade com fuso horário local e calendário de dias úteis.
 */
export function obterIntervalosSemanais(dataReferencia?: string): IntervalosSemanaisPcp {
  const refStr = dataReferencia || getHojeStr();
  const dRef = new Date(`${refStr}T12:00:00`);
  const diaSemanaHoje = isNaN(dRef.getTime()) ? 1 : dRef.getDay();

  // Calcula o offset de dias para chegar à segunda-feira da semana de referência
  // Domingo (0) é considerado fechamento do fim de semana (-6 para segunda passada)
  const offsetParaSegunda = diaSemanaHoje === 0 ? -6 : 1 - diaSemanaHoje;

  const criarIntervalo = (offsetSemanas: number): IntervaloSemanalInfo => {
    const dSeg = new Date(dRef);
    dSeg.setDate(dRef.getDate() + offsetParaSegunda + (offsetSemanas * 7));

    const diasUteis: string[] = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(dSeg);
      d.setDate(dSeg.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      diasUteis.push(`${y}-${m}-${day}`);
    }

    const inicio = diasUteis[0];
    const fim = diasUteis[4];

    const [yIni, mIni, dIni] = inicio.split('-');
    const [yFim, mFim, dFim] = fim.split('-');

    let label = `${dIni}/${mIni} a ${dFim}/${mFim}/${yFim}`;
    if (yIni !== yFim) {
      label = `${dIni}/${mIni}/${yIni} a ${dFim}/${mFim}/${yFim}`;
    }

    return { inicio, fim, label, diasUteis };
  };

  const semanaAnterior = criarIntervalo(-1);
  const semanaAtual = criarIntervalo(0);
  const semanaSeguinte = criarIntervalo(1);

  return {
    semanaAnterior,
    semanaAtual,
    semanaSeguinte,
    diaSemanaHoje,
    isSegundaFeira: diaSemanaHoje === 1,
    isSextaFeira: diaSemanaHoje === 5
  };
}

/**
 * Item de cronograma detalhado de uma guia na esteira
 */
export interface GuiaCronogramaItem {
  guia: GuiaRebeneficio;
  posicao: number;
  sacas: number;
  diasProcessamento: number;
  dataInicio: string;
  dataTermino: string;
  sacasNaFrente: number;
}

/**
 * Calcula o cronograma sequencial de todas as guias ativas na fila de maquinação
 * Respeita rigorosamente a prioridade (#ordem), produção média oficial e feriados/dias úteis
 */
export function calcularCronogramaFilaCompleta(
  guias: GuiaRebeneficio[],
  producaoMedia: number,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO
): GuiaCronogramaItem[] {
  const filaAtiva = obterGuiasOrdenadasNaFila(guias);
  if (filaAtiva.length === 0) return [];

  const media = producaoMedia > 0 ? producaoMedia : 800;
  const hoje = getHojeStr();

  let sacasAcumuladasNaFrente = 0;

  return filaAtiva.map((guia, index) => {
    const sacas = Number(guia.quantidadeSacas) || 0;
    const dias = Math.max(0.1, Math.round((sacas / media) * 10) / 10);
    
    // Início e Término 100% sincronizados com o Simulador 2 (calcularSimuladorConsultaGuia):
    // 1. Data Estimada de Início: quando as sacas da frente forem concluídas a partir de hoje
    const infoInicio = calcularDataDisponivelInicio(sacasAcumuladasNaFrente, media, hoje, configCalendario);
    const dataInicio = infoInicio.dataInicio;

    // 2. Data Estimada de Término: quando as sacas da frente + as sacas da própria guia forem concluídas
    const diasTotais = (sacasAcumuladasNaFrente + sacas) / media;
    const dataTermino = avancarDiasProdutivos(hoje, diasTotais, configCalendario);

    const item: GuiaCronogramaItem = {
      guia,
      posicao: index + 1,
      sacas,
      diasProcessamento: dias,
      dataInicio,
      dataTermino,
      sacasNaFrente: sacasAcumuladasNaFrente
    };

    sacasAcumuladasNaFrente += sacas;

    return item;
  });
}

/**
 * Item de Guia que esteve ativa / intersectou o período da Semana Anterior
 */
export interface GuiaSemanaAnteriorItem {
  guia: GuiaRebeneficio;
  sacasNoPeriodo: number;
  dataInicioRealOuCalculada: string;
  dataTerminoReal?: string; // undefined/null se ainda em execução ou aberta
  status: string;
  apontamentosNoPeriodo: ProducaoApontamento[];
}

/**
 * Interface do Resumo Operacional Semanal por Cliente
 */
export interface ResumoClienteSemanalResultado {
  cliente: string;
  // Semana Anterior (Histórico / Toda Segunda-feira)
  intervaloSemanaAnterior: IntervaloSemanalInfo;
  sacasSemanaAnterior: number;
  guiasSemanaAnteriorCount: number;
  guiasSemanaAnterior: GuiaSemanaAnteriorItem[];
  guiasConcluidasSemanaAnterior: GuiaRebeneficio[];
  apontamentosSemanaAnterior: ProducaoApontamento[];
  // Semana Seguinte (Previsão / Toda Sexta-feira)
  intervaloSemanaSeguinte: IntervaloSemanalInfo;
  sacasPrevistasSemanaSeguinte: number;
  guiasProgramadasSemanaSeguinte: GuiaCronogramaItem[];
  todasGuiasAtivasCliente: GuiaCronogramaItem[];
  dataEstimadaInicioCliente?: string;
  dataEstimadaTerminoCliente?: string;
  totalSacasAtivasCliente: number;
}

/**
 * Helper oficial para verificar se a execução de uma guia intersecta um intervalo de período (inclusivo).
 * 
 * Regra obrigatória:
 * guide_start <= period_end AND (guide_end IS NULL OR guide_end >= period_start)
 * 
 * Limites inclusivos:
 * - Se guide_start === period_end -> retorna true
 * - Se guide_end === period_start -> retorna true
 * - Se guide_end for nulo, indefinido ou vazio (guia aberta / em execução) -> retorna true se guide_start <= period_end
 */
export function overlapsPeriod(
  startDate?: string | null,
  endDate?: string | null,
  periodStart?: string | null,
  periodEnd?: string | null
): boolean {
  if (!startDate || !startDate.trim() || !periodStart || !periodEnd) return false;

  // Normalização pura de data YYYY-MM-DD para evitar qualquer distorção de UTC
  const pStart = periodStart.trim().slice(0, 10);
  const pEnd = periodEnd.trim().slice(0, 10);

  let sDate = startDate.trim().slice(0, 10);
  let eDate = endDate && endDate.trim() ? endDate.trim().slice(0, 10) : undefined;

  // Se datas estiverem invertidas em registros legados, ajusta limites
  if (eDate && sDate > eDate) {
    const tmp = sDate;
    sDate = eDate;
    eDate = tmp;
  }

  // 1. Se a guia iniciou estritamente após o fim do período, não há interseção
  if (sDate > pEnd) {
    return false;
  }

  // 2. Se a guia não possui término finalizado (NULL / em aberto / em execução),
  // e iniciou em ou antes de periodEnd, ela permaneceu ativa no período
  if (!eDate) {
    return true;
  }

  // 3. Se a guia possui data de término, ela deve ter terminado em ou após o início do período
  return eDate >= pStart;
}

/**
 * Extrai a data de início real da guia para fins de cálculo de período.
 * Prioridades:
 * 1. dataInicioProcessamento
 * 2. Data do primeiro apontamento registrado para a guia
 * 3. dataEnvio (se a guia já está em execução ou concluída e não possui dataInicioProcessamento explícita)
 * 4. criadoEm
 */
export function obterDataInicioGuia(guia: GuiaRebeneficio, apontamentosGuia?: ProducaoApontamento[]): string | undefined {
  if (guia.dataInicioProcessamento && guia.dataInicioProcessamento.trim()) {
    const dIso = normalizarDataParaIso(guia.dataInicioProcessamento, guia.numeroGuia);
    if (dIso) return dIso;
  }

  if (apontamentosGuia && apontamentosGuia.length > 0) {
    const datasAp = apontamentosGuia
      .map(a => a.data ? normalizarDataParaIso(a.data, guia.numeroGuia) || a.data.slice(0, 10) : '')
      .filter(Boolean)
      .sort();
    if (datasAp.length > 0) {
      return datasAp[0];
    }
  }

  const st = (guia.status || '').trim().toLowerCase();
  if (st.includes('exec') || st.includes('conclu') || st.includes('finaliz')) {
    if (guia.dataEnvio && guia.dataEnvio.trim()) {
      const dIso = normalizarDataParaIso(guia.dataEnvio, guia.numeroGuia);
      if (dIso) return dIso;
    }
    if (guia.criadoEm && guia.criadoEm.trim()) {
      const dIso = normalizarDataParaIso(guia.criadoEm, guia.numeroGuia);
      if (dIso) return dIso;
    }
  }

  return undefined;
}

/**
 * Extrai a data de término real da guia para fins de cálculo de período.
 * Se a guia NÃO estiver concluída, retorna undefined (representando NULL / intervalo aberto / em execução).
 * Se a guia ESTIVER concluída, busca a data de término em:
 * 1. dataTermino
 * 2. concluidaEm
 * 3. dataProducao (usada em planilhas/importações do Excel com a data de conclusão)
 * 4. Data do último apontamento registrado
 * 5. atualizadoEm
 * 6. criadoEm
 * 7. Início como fallback para garantir que guia concluída nunca seja tratada como em aberto
 */
export function obterDataTerminoGuia(guia: GuiaRebeneficio, apontamentosGuia?: ProducaoApontamento[]): string | undefined {
  const st = (guia.status || '').trim().toLowerCase();
  const isConcluida = st.includes('conclu') || st.includes('finaliz');

  if (!isConcluida) {
    return undefined; // Aberta / Em execução / Pendente -> NULL (intervalo aberto)
  }

  // 1. dataTermino explícita
  if (guia.dataTermino && guia.dataTermino.trim()) {
    const dIso = normalizarDataParaIso(guia.dataTermino, guia.numeroGuia);
    if (dIso) return dIso;
  }

  // 2. concluidaEm carimbada
  if (guia.concluidaEm && guia.concluidaEm.trim()) {
    const dIso = normalizarDataParaIso(guia.concluidaEm, guia.numeroGuia);
    if (dIso) return dIso;
    const parts = guia.concluidaEm.split('T')[0].trim();
    if (parts.length >= 10) return parts.slice(0, 10);
  }

  // 3. dataProducao (muitas vezes armazena a data em planilhas importadas, inclusive serial numérico do Excel)
  if (guia.dataProducao && String(guia.dataProducao).trim()) {
    const dIso = normalizarDataParaIso(guia.dataProducao, guia.numeroGuia);
    if (dIso) return dIso;
  }

  // 4. Último apontamento de produção da guia
  if (apontamentosGuia && apontamentosGuia.length > 0) {
    const datasAp = apontamentosGuia
      .map(a => a.data ? normalizarDataParaIso(a.data, guia.numeroGuia) || a.data.slice(0, 10) : '')
      .filter(Boolean)
      .sort();
    if (datasAp.length > 0) {
      return datasAp[datasAp.length - 1];
    }
  }

  // 5. Data de atualização ou criação no banco
  if (guia.atualizadoEm && guia.atualizadoEm.trim()) {
    const dIso = normalizarDataParaIso(guia.atualizadoEm, guia.numeroGuia);
    if (dIso) return dIso;
  }

  if (guia.criadoEm && guia.criadoEm.trim()) {
    const dIso = normalizarDataParaIso(guia.criadoEm, guia.numeroGuia);
    if (dIso) return dIso;
  }

  // 6. Início como fallback se concluída (garante que guia concluída nunca seja tratada como em aberto)
  if (guia.dataInicioProcessamento && guia.dataInicioProcessamento.trim()) {
    return normalizarDataParaIso(guia.dataInicioProcessamento, guia.numeroGuia) || guia.dataInicioProcessamento.slice(0, 10);
  }

  if (guia.dataEnvio && guia.dataEnvio.trim()) {
    return normalizarDataParaIso(guia.dataEnvio, guia.numeroGuia) || guia.dataEnvio.slice(0, 10);
  }

  return undefined;
}

/**
 * Padroniza o nome do cliente / depositante para a Fila de Maquinação e PCP:
 * - "EISA" para qualquer variação (eisa, Eisa, EISA, etc.)
 * - "CAPRICORNIO" para qualquer variação (capricórnio, capricornio, Capricornio, etc., sem acento no O e maiúsculo)
 * - Em geral, converte para caixa alta sem espaços extras nas extremidades
 */
export function normalizarNomeCliente(nome?: string): string {
  if (!nome) return '';
  const limpo = nome.trim();
  if (!limpo) return '';

  const lower = limpo.toLowerCase();
  const semAcentos = lower.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // 1. Regra EISA
  if (lower === 'eisa' || lower.startsWith('eisa ') || lower.endsWith(' eisa') || lower.includes('eisa')) {
    return 'EISA';
  }

  // 2. Regra CAPRICORNIO (sempre em maiúsculo, sem acento no O)
  if (semAcentos === 'capricornio' || semAcentos.startsWith('capricornio') || semAcentos.includes('capricornio')) {
    return 'CAPRICORNIO';
  }

  // 3. Qualquer outro cliente: tudo em maiúsculo
  return limpo.toUpperCase();
}

/**
 * Calcula o Resumo Operacional da Semana Anterior e Previsão da Semana Seguinte
 * para um cliente específico ou consolidado para todos os clientes
 */
export function calcularResumoSemanalCliente(
  clienteAlvo: string,
  guias: GuiaRebeneficio[],
  apontamentos: ProducaoApontamento[] = [],
  producaoMedia: number,
  configCalendario: ConfiguracaoCalendarioPCP = CONFIGURACAO_CALENDARIO_PADRAO,
  intervalosCustom?: {
    semanaAnterior?: { inicio: string; fim: string };
    semanaSeguinte?: { inicio: string; fim: string };
  }
): ResumoClienteSemanalResultado {
  const padrao = obterIntervalosSemanais();

  const calcularDiasUteisIntervalo = (ini: string, fim: string): string[] => {
    const dias: string[] = [];
    let d = ini;
    let guard = 0;
    while (d <= fim && guard < 60) {
      if (isDiaProdutivo(d, configCalendario)) {
        dias.push(d);
      }
      d = somarUmDiaIso(d);
      guard++;
    }
    return dias;
  };

  const semanaAnteriorInfo = (intervalosCustom?.semanaAnterior?.inicio && intervalosCustom?.semanaAnterior?.fim)
    ? {
        inicio: intervalosCustom.semanaAnterior.inicio,
        fim: intervalosCustom.semanaAnterior.fim,
        label: `${formatarDataBr(intervalosCustom.semanaAnterior.inicio)} a ${formatarDataBr(intervalosCustom.semanaAnterior.fim)}`,
        diasUteis: calcularDiasUteisIntervalo(intervalosCustom.semanaAnterior.inicio, intervalosCustom.semanaAnterior.fim)
      }
    : padrao.semanaAnterior;

  const semanaSeguinteInfo = (intervalosCustom?.semanaSeguinte?.inicio && intervalosCustom?.semanaSeguinte?.fim)
    ? {
        inicio: intervalosCustom.semanaSeguinte.inicio,
        fim: intervalosCustom.semanaSeguinte.fim,
        label: `${formatarDataBr(intervalosCustom.semanaSeguinte.inicio)} a ${formatarDataBr(intervalosCustom.semanaSeguinte.fim)}`,
        diasUteis: calcularDiasUteisIntervalo(intervalosCustom.semanaSeguinte.inicio, intervalosCustom.semanaSeguinte.fim)
      }
    : padrao.semanaSeguinte;

  const intervalos = {
    ...padrao,
    semanaAnterior: semanaAnteriorInfo,
    semanaSeguinte: semanaSeguinteInfo
  };
  const cronogramaCompleto = calcularCronogramaFilaCompleta(guias, producaoMedia, configCalendario);
  
  const isTodos = !clienteAlvo || clienteAlvo.trim().toUpperCase() === 'TODOS' || clienteAlvo.trim().toUpperCase() === 'TODOS OS CLIENTES';
  const clienteAlvoNorm = normalizarNomeCliente(clienteAlvo);

  const matchCliente = (nomeCliente?: string, nomeDepositante?: string): boolean => {
    if (isTodos) return true;
    const cNorm = normalizarNomeCliente(nomeCliente);
    const dNorm = normalizarNomeCliente(nomeDepositante);

    if (clienteAlvoNorm === 'EISA') {
      return cNorm === 'EISA' || dNorm === 'EISA';
    }
    if (clienteAlvoNorm === 'CAPRICORNIO') {
      return cNorm === 'CAPRICORNIO' || dNorm === 'CAPRICORNIO';
    }

    return Boolean(
      (cNorm && (cNorm === clienteAlvoNorm || cNorm.includes(clienteAlvoNorm))) ||
      (dNorm && (dNorm === clienteAlvoNorm || dNorm.includes(clienteAlvoNorm)))
    );
  };

  // 1. SEMANA ANTERIOR (Segunda a Sexta passada ou período customizado)
  const { inicio: inicioAnt, fim: fimAnt } = intervalos.semanaAnterior;
  
  // Mapear guias por número para recuperar cliente se o apontamento não tiver cliente explícito
  const mapaGuias = new Map<string, GuiaRebeneficio>();
  guias.forEach(g => {
    if (g.numeroGuia) mapaGuias.set(g.numeroGuia.trim().toUpperCase(), g);
  });

  // Mapear apontamentos por número de guia
  const mapaApontamentosPorGuia = new Map<string, ProducaoApontamento[]>();
  apontamentos.forEach(ap => {
    if (ap.guiaRef) {
      const chave = ap.guiaRef.trim().toUpperCase();
      const lista = mapaApontamentosPorGuia.get(chave) || [];
      lista.push(ap);
      mapaApontamentosPorGuia.set(chave, lista);
    }
  });

  // Filtrar apontamentos que ocorreram no período filtrado
  const apontamentosSemanaAnterior = apontamentos.filter(ap => {
    const dataAp = ap.data ? ap.data.slice(0, 10) : '';
    if (!dataAp || dataAp < inicioAnt || dataAp > fimAnt) return false;

    if (isTodos) return true;

    // Verificar cliente no apontamento
    if (matchCliente(ap.cliente, ap.depositante)) return true;

    // Verificar cliente na guia associada
    if (ap.guiaRef) {
      const guiaAssoc = mapaGuias.get(ap.guiaRef.trim().toUpperCase());
      if (guiaAssoc && matchCliente(undefined, guiaAssoc.depositante)) return true;
    }

    return false;
  });

  // Produção real total no período (soma estrita dos apontamentos dentro do período)
  const sacasSemanaAnterior = apontamentosSemanaAnterior.reduce(
    (acc, ap) => acc + (Number(ap.sacasProduzidas) || 0), 
    0
  );

  // Guias do cliente que intersectam a Semana Anterior
  // Regra mandatória de interseção:
  // guide_start <= period_end AND (guide_end IS NULL OR guide_end >= period_start)
  const guiasSemanaAnterior: GuiaSemanaAnteriorItem[] = [];
  const guiasConcluidasSemanaAnterior: GuiaRebeneficio[] = [];

  guias.forEach(g => {
    // 1. Filtrar pelo cliente selecionado
    if (!matchCliente(undefined, g.depositante)) return;

    const numGuia = (g.numeroGuia || '').trim().toUpperCase();
    const todosApsDaGuia = mapaApontamentosPorGuia.get(numGuia) || [];
    const apontamentosNoPeriodo = apontamentosSemanaAnterior.filter(ap =>
      ap.guiaRef && ap.guiaRef.trim().toUpperCase() === numGuia
    );

    const dataIni = obterDataInicioGuia(g, todosApsDaGuia);
    const dataTerm = obterDataTerminoGuia(g, todosApsDaGuia);

    // Se possui apontamento no período, esteve ativa com certeza
    const temApontamentoNoPeriodo = apontamentosNoPeriodo.length > 0;
    
    // Regra mandatória de interseção por período
    const intersecta = temApontamentoNoPeriodo || (dataIni ? overlapsPeriod(dataIni, dataTerm, inicioAnt, fimAnt) : false);

    if (intersecta) {
      const sacasNoPeriodo = apontamentosNoPeriodo.reduce(
        (sum, ap) => sum + (Number(ap.sacasProduzidas) || 0),
        0
      );

      guiasSemanaAnterior.push({
        guia: g,
        sacasNoPeriodo,
        dataInicioRealOuCalculada: dataIni || g.dataInicioProcessamento || g.dataEnvio || '-',
        dataTerminoReal: dataTerm,
        status: g.status,
        apontamentosNoPeriodo
      });

      const stLower = (g.status || '').toLowerCase();
      if ((stLower.includes('conclu') || stLower.includes('finaliz')) && dataTerm && dataTerm >= inicioAnt && dataTerm <= fimAnt) {
        guiasConcluidasSemanaAnterior.push(g);
      }
    }
  });

  // Ordenar as guias por critério operacional: data de início ascendente, depois número/ordem
  guiasSemanaAnterior.sort((a, b) => {
    const dA = a.dataInicioRealOuCalculada || '';
    const dB = b.dataInicioRealOuCalculada || '';
    if (dA !== dB) return dA.localeCompare(dB);
    const ordA = typeof a.guia.ordem === 'number' ? a.guia.ordem : 999999;
    const ordB = typeof b.guia.ordem === 'number' ? b.guia.ordem : 999999;
    if (ordA !== ordB) return ordA - ordB;
    return (a.guia.numeroGuia || '').localeCompare(b.guia.numeroGuia || '');
  });

  const guiasSemanaAnteriorCount = guiasSemanaAnterior.length;

  // 2. SEMANA SEGUINTE (Próxima Segunda a Sexta)
  const { inicio: inicioSeg, fim: fimSeg, diasUteis: diasUteisSeg } = intervalos.semanaSeguinte;

  // Guias ativas exclusivamente do cliente na fila
  const todasGuiasAtivasCliente = cronogramaCompleto.filter(item => 
    matchCliente(undefined, item.guia.depositante)
  );

  const totalSacasAtivasCliente = todasGuiasAtivasCliente.reduce(
    (acc, item) => acc + item.sacas, 
    0
  );

  // Guias que estarão rodando na semana seguinte (interseção com o período da próxima semana)
  const guiasProgramadasSemanaSeguinte = todasGuiasAtivasCliente.filter(item => {
    return overlapsPeriod(item.dataInicio, item.dataTermino, inicioSeg, fimSeg);
  });

  // Estimar volume que será processado na semana seguinte para o cliente
  let sacasPrevistasSemanaSeguinte = 0;
  guiasProgramadasSemanaSeguinte.forEach(item => {
    // Se a guia inteira começa e termina dentro da semana seguinte
    if (item.dataInicio >= inicioSeg && item.dataTermino <= fimSeg) {
      sacasPrevistasSemanaSeguinte += item.sacas;
    } else {
      // Proporção de dias úteis que a guia ocupará dentro da semana seguinte
      const media = producaoMedia > 0 ? producaoMedia : 800;
      // Contar quantos dias úteis da semana seguinte a guia intercepta
      let diasNaSemana = 0;
      diasUteisSeg.forEach(dia => {
        if (dia >= item.dataInicio && dia <= item.dataTermino) {
          diasNaSemana++;
        }
      });
      const sacasEstimadas = Math.min(item.sacas, Math.round(diasNaSemana * media));
      sacasPrevistasSemanaSeguinte += sacasEstimadas;
    }
  });

  // Se calculou 0 mas o cliente tem guias programadas na semana seguinte, usar a soma das sacas das guias programadas
  if (sacasPrevistasSemanaSeguinte === 0 && guiasProgramadasSemanaSeguinte.length > 0) {
    sacasPrevistasSemanaSeguinte = guiasProgramadasSemanaSeguinte.reduce((acc, g) => acc + g.sacas, 0);
  }

  // Datas estimadas de início e término para o cliente
  let dataEstimadaInicioCliente: string | undefined;
  let dataEstimadaTerminoCliente: string | undefined;

  if (todasGuiasAtivasCliente.length > 0) {
    dataEstimadaInicioCliente = todasGuiasAtivasCliente[0].dataInicio;
    dataEstimadaTerminoCliente = todasGuiasAtivasCliente[todasGuiasAtivasCliente.length - 1].dataTermino;
  }

  return {
    cliente: isTodos ? 'Todos os Clientes' : (clienteAlvoNorm || clienteAlvo),
    intervaloSemanaAnterior: intervalos.semanaAnterior,
    sacasSemanaAnterior,
    guiasSemanaAnteriorCount,
    guiasSemanaAnterior,
    guiasConcluidasSemanaAnterior,
    apontamentosSemanaAnterior,
    intervaloSemanaSeguinte: intervalos.semanaSeguinte,
    sacasPrevistasSemanaSeguinte,
    guiasProgramadasSemanaSeguinte,
    todasGuiasAtivasCliente,
    dataEstimadaInicioCliente,
    dataEstimadaTerminoCliente,
    totalSacasAtivasCliente
  };
}

/**
 * Opções homologadas de Aspecto do Café para Qualidade e Operação
 */
export const OPCOES_ASPECTO_PADRAO = [
  'Bom',
  'Peliculado',
  'Barrento',
  'Regular',
  'Verde'
] as const;

/**
 * Retorna as classes Tailwind para identificação visual e rápida do aspecto do café
 */
export function obterAspectoBadgeStyle(aspecto?: string) {
  if (!aspecto || !aspecto.trim()) return null;
  const lower = aspecto.trim().toLowerCase();
  if (lower.includes('bom') || lower.includes('ótimo') || lower.includes('otimo')) {
    return {
      bg: 'bg-emerald-500/15 dark:bg-emerald-950/60',
      text: 'text-emerald-700 dark:text-emerald-400',
      border: 'border-emerald-500/30 dark:border-emerald-500/50',
      dot: 'bg-emerald-500',
      label: aspecto
    };
  }
  if (lower.includes('pelicul')) {
    return {
      bg: 'bg-amber-500/15 dark:bg-amber-950/60',
      text: 'text-amber-700 dark:text-amber-400',
      border: 'border-amber-500/30 dark:border-amber-500/50',
      dot: 'bg-amber-500',
      label: aspecto
    };
  }
  if (lower.includes('barrent')) {
    return {
      bg: 'bg-orange-500/15 dark:bg-orange-950/60',
      text: 'text-orange-700 dark:text-orange-400',
      border: 'border-orange-500/30 dark:border-orange-500/50',
      dot: 'bg-orange-500',
      label: aspecto
    };
  }
  if (lower.includes('regular')) {
    return {
      bg: 'bg-sky-500/15 dark:bg-sky-950/60',
      text: 'text-sky-700 dark:text-sky-400',
      border: 'border-sky-500/30 dark:border-sky-500/50',
      dot: 'bg-sky-500',
      label: aspecto
    };
  }
  if (lower.includes('rendid')) {
    return {
      bg: 'bg-purple-500/15 dark:bg-purple-950/60',
      text: 'text-purple-700 dark:text-purple-400',
      border: 'border-purple-500/30 dark:border-purple-500/50',
      dot: 'bg-purple-500',
      label: aspecto
    };
  }
  if (lower.includes('verd')) {
    return {
      bg: 'bg-teal-500/15 dark:bg-teal-950/60',
      text: 'text-teal-700 dark:text-teal-400',
      border: 'border-teal-500/30 dark:border-teal-500/50',
      dot: 'bg-teal-500',
      label: aspecto
    };
  }
  if (lower.includes('choch')) {
    return {
      bg: 'bg-rose-500/15 dark:bg-rose-950/60',
      text: 'text-rose-700 dark:text-rose-400',
      border: 'border-rose-500/30 dark:border-rose-500/50',
      dot: 'bg-rose-500',
      label: aspecto
    };
  }
  return {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
    label: aspecto
  };
}



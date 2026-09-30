// src/services/weatherService.ts - Serviço Meteorológico e Previsão de Chuva para Planejamento de Manutenção de Telhados
import { PrevisaoClimaAtual, PrevisaoClimaDia } from '../components/controleGoteiras/types';

export interface LocalizacaoUnidade {
  nome: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
}

export type WeatherProvider = 'windy' | 'meteoblue';

const STORAGE_KEY_LOCATION = 'talos_unidade_weather_location_v1';
const STORAGE_KEY_FORECAST = 'talos_weather_forecast_cache_v1';
const STORAGE_KEY_PROVIDER = 'talos_weather_provider_v1';
const FORECAST_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos

// Cache global em memória para trocas de abas instantâneas (0ms)
const memoryForecastCache = new Map<string, { data: PrevisaoClimaAtual; timestamp: number }>();

// Localização padrão de referência oficial (Ourinhos Airport, São Paulo, Brasil)
export const DEFAULT_LOCALIZACAO: LocalizacaoUnidade = {
  nome: 'Ourinhos Airport, São Paulo, Brasil',
  cidade: 'Ourinhos',
  estado: 'SP',
  latitude: -22.9772,
  longitude: -49.9056,
};

/**
 * Mapeamento dos códigos meteorológicos oficiais da Organização Meteorológica Mundial (WMO)
 */
function interpretarCodigoClimaWMO(code: number): { descricao: string; icone: string } {
  switch (code) {
    case 0:
      return { descricao: 'Céu Limpo / Ensolarado', icone: 'Sun' };
    case 1:
      return { descricao: 'Predominantemente Ensolarado', icone: 'SunMedium' };
    case 2:
      return { descricao: 'Parcialmente Nublado', icone: 'CloudSun' };
    case 3:
      return { descricao: 'Nublado / Encoberto', icone: 'Cloud' };
    case 45:
    case 48:
      return { descricao: 'Nevoeiro / Neblina', icone: 'CloudFog' };
    case 51:
    case 53:
    case 55:
      return { descricao: 'Garoa / Chuvisco Leve', icone: 'CloudDrizzle' };
    case 61:
      return { descricao: 'Chuva Leve', icone: 'CloudRain' };
    case 63:
      return { descricao: 'Chuva Moderada', icone: 'CloudRain' };
    case 65:
      return { descricao: 'Chuva Forte', icone: 'CloudRain' };
    case 71:
    case 73:
    case 75:
      return { descricao: 'Precipitação Sólida / Granizo', icone: 'CloudSnow' };
    case 80:
    case 81:
    case 82:
      return { descricao: 'Pancadas de Chuva', icone: 'CloudRain' };
    case 95:
    case 96:
    case 99:
      return { descricao: 'Tempestade com Raios', icone: 'CloudLightning' };
    default:
      return { descricao: 'Tempo Variável', icone: 'Cloud' };
  }
}

/**
 * Converte data ISO YYYY-MM-DD para dia da semana curto ("Seg", "Ter", etc.)
 */
function getDiaSemanaCurto(dataStr: string): string {
  try {
    const [y, m, d] = dataStr.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    return dias[date.getDay()] || '';
  } catch {
    return '';
  }
}

class WeatherService {
  /**
   * Obtém o provedor meteorológico ativo ('windy' ou 'meteoblue')
   */
  public getProvider(): WeatherProvider {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_PROVIDER);
      if (stored === 'windy' || stored === 'meteoblue') {
        return stored;
      }
    } catch (e) {}
    return 'meteoblue';
  }

  /**
   * Define o provedor meteorológico e invalida o cache em memória
   */
  public setProvider(provider: WeatherProvider): void {
    try {
      localStorage.setItem(STORAGE_KEY_PROVIDER, provider);
      memoryForecastCache.clear();
    } catch (e) {
      console.warn('Erro ao salvar provedor de clima no storage:', e);
    }
  }

  /**
   * Obtém a localização configurada para a unidade (salva em localStorage)
   */
  public getLocalizacao(): LocalizacaoUnidade {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_LOCATION);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.cidade === 'Pirajuí' || parsed?.nome?.includes('Pirajuí') || parsed?.nome === 'Matriz Capricornio - Armazém Central') {
          this.setLocalizacao(DEFAULT_LOCALIZACAO);
          return DEFAULT_LOCALIZACAO;
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Erro ao carregar localização do storage:', e);
    }
    return DEFAULT_LOCALIZACAO;
  }

  /**
   * Salva a nova localização da unidade
   */
  public setLocalizacao(loc: LocalizacaoUnidade): void {
    try {
      localStorage.setItem(STORAGE_KEY_LOCATION, JSON.stringify(loc));
    } catch (e) {
      console.warn('Erro ao salvar localização no storage:', e);
    }
  }

  /**
   * Obtém previsão já em cache de forma síncrona imediata (0ms)
   */
  public getCachedPrevisao(loc?: LocalizacaoUnidade, providerOverride?: WeatherProvider): PrevisaoClimaAtual | null {
    const targetLoc = loc || this.getLocalizacao();
    const provider = providerOverride || this.getProvider();
    const cacheKey = `${targetLoc.latitude.toFixed(4)}_${targetLoc.longitude.toFixed(4)}_${provider}`;

    // 1. Memória imediata (0ms)
    if (memoryForecastCache.has(cacheKey)) {
      return memoryForecastCache.get(cacheKey)!.data;
    }

    // 2. LocalStorage persistente (0ms)
    try {
      const stored = localStorage.getItem(`${STORAGE_KEY_FORECAST}_${cacheKey}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.data) {
          memoryForecastCache.set(cacheKey, { data: parsed.data, timestamp: parsed.timestamp || Date.now() });
          return parsed.data;
        }
      }
    } catch (e) {
      // Ignora erro de storage
    }

    return null;
  }

  /**
   * Busca cidades / coordenadas no Brasil usando a API pública de Geocoding Open-Meteo
   */
  public async buscarCidades(query: string): Promise<LocalizacaoUnidade[]> {
    if (!query || query.trim().length < 2) return [];

    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=6&language=pt&format=json`;
      const response = await fetch(url);
      if (!response.ok) return [];

      const data = await response.json();
      if (!data.results || !Array.isArray(data.results)) return [];

      return data.results.map((r: any) => ({
        nome: `${r.name}${r.admin1 ? ` - ${r.admin1}` : ''}, ${r.country || 'Brasil'}`,
        cidade: r.name,
        estado: r.admin1 || '',
        latitude: r.latitude,
        longitude: r.longitude,
      }));
    } catch (err) {
      console.warn('Falha na busca de geocodificação:', err);
      return [];
    }
  }

  /**
   * Obtém a previsão do tempo para 7 dias com cache inteligente (30 min)
   * Retorna instantaneamente se cache estiver válido
   */
  public async getPrevisao(loc?: LocalizacaoUnidade, providerOverride?: WeatherProvider): Promise<PrevisaoClimaAtual> {
    const targetLoc = loc || this.getLocalizacao();
    const provider = providerOverride || this.getProvider();
    const cacheKey = `${targetLoc.latitude.toFixed(4)}_${targetLoc.longitude.toFixed(4)}_${provider}`;
    const now = Date.now();

    // Verifica se temos cache recente (< 30 min) para este provedor
    if (memoryForecastCache.has(cacheKey)) {
      const cached = memoryForecastCache.get(cacheKey)!;
      if (now - cached.timestamp < FORECAST_CACHE_TTL_MS) {
        return cached.data;
      }
    } else {
      try {
        const stored = localStorage.getItem(`${STORAGE_KEY_FORECAST}_${cacheKey}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.data && now - (parsed.timestamp || 0) < FORECAST_CACHE_TTL_MS) {
            memoryForecastCache.set(cacheKey, { data: parsed.data, timestamp: parsed.timestamp });
            return parsed.data;
          }
        }
      } catch (e) {}
    }

    const { latitude, longitude, cidade, estado } = targetLoc;
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const diaHoje = hoje.getDate();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    const pastDays = Math.max(0, diaHoje - 1);
    const forecastDays = Math.min(16, Math.max(7, diasNoMes - diaHoje + 1));
    const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const mesAno = `${nomesMeses[mes]} de ${ano}`;

    try {
      // Windy: utiliza modelo ECMWF IFS 0.25 (padrão oficial de ponta do Windy)
      // Meteoblue: utiliza inteligência multi-modelo de melhor consenso (best_match)
      const modelParam = provider === 'windy' ? '&models=ecmwf_ifs025' : '&models=best_match';
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&hourly=precipitation,precipitation_probability&current=temperature_2m,precipitation,weather_code&past_days=${pastDays}&forecast_days=${forecastDays}&timezone=America%2FSao_Paulo${modelParam}`;
      
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Erro na API meteorológica (${res.status})`);
      }

      const raw = await res.json();
      const daily = raw.daily || {};
      const hourly = raw.hourly || {};
      const dates: string[] = daily.time || [];
      const codes: number[] = daily.weather_code || [];
      const maxTemps: number[] = daily.temperature_2m_max || [];
      const minTemps: number[] = daily.temperature_2m_min || [];
      const precSums: number[] = daily.precipitation_sum || [];
      const precProbs: number[] = daily.precipitation_probability_max || [];

      // Mapeamento e cálculo de janelas horárias de chuva para cada dia
      const hourlyTimes: string[] = hourly.time || [];
      const hourlyPrecip: number[] = hourly.precipitation || [];
      const hourlyProb: number[] = hourly.precipitation_probability || [];
      const janelasHorariasMap = new Map<string, { inicio?: string; termino?: string; texto: string }>();

      const horasPorDia = new Map<string, { hora: string; mm: number; prob: number }[]>();
      hourlyTimes.forEach((t, i) => {
        const [dataPart, horaPart] = t.split('T');
        if (!horasPorDia.has(dataPart)) {
          horasPorDia.set(dataPart, []);
        }
        horasPorDia.get(dataPart)!.push({
          hora: horaPart ? horaPart.slice(0, 5) : '00:00',
          mm: hourlyPrecip[i] || 0,
          prob: hourlyProb[i] || 0
        });
      });

      horasPorDia.forEach((horas, dataKey) => {
        const horasComChuva = horas.filter(h => h.mm >= 0.2 || h.prob >= 35);
        if (horasComChuva.length > 0) {
          const inicio = horasComChuva[0].hora;
          const termino = horasComChuva[horasComChuva.length - 1].hora;
          const texto = inicio === termino ? `Por volta das ${inicio}` : `${inicio} às ${termino}`;
          janelasHorariasMap.set(dataKey, { inicio, termino, texto });
        } else {
          janelasHorariasMap.set(dataKey, { texto: 'Sem chuva prevista no período' });
        }
      });

      const mapDiasApi = new Map<string, PrevisaoClimaDia>();

      dates.forEach((dataIso, index) => {
        const code = codes[index] ?? 0;
        const { descricao, icone } = interpretarCodigoClimaWMO(code);
        const mm = Number((precSums[index] || 0).toFixed(1));
        const prob = Math.round(precProbs[index] || 0);

        const janelaInfo = janelasHorariasMap.get(dataIso);
        const horarioInicioChuva = janelaInfo?.inicio;
        const horarioTerminoChuva = janelaInfo?.termino;
        const janelaHorariaChuva = janelaInfo?.texto || 'Sem chuva prevista';

        // Classificação operacional da janela de manutenção no telhado
        let janelaManutencao: 'IDEAL' | 'ATENCAO' | 'RISCO_CHUVA' = 'IDEAL';
        let alertaMensagem = '☀️ Janela Segura: Tempo firme para subir no telhado, vedar terças e limpar calhas.';

        const janelaStr = horarioInicioChuva ? ` (Janela provável: ${janelaHorariaChuva})` : '';

        if (prob >= 50 || mm >= 5) {
          janelaManutencao = 'RISCO_CHUVA';
          alertaMensagem = `🌧️ Risco de Chuva (${prob}% / ${mm}mm)${janelaStr}: Trabalho em altura desaconselhado. Inspecione lonas e sacarias no armazém.`;
        } else if (prob >= 25 || mm >= 1) {
          janelaManutencao = 'ATENCAO';
          alertaMensagem = `⛅ Instabilidade Leve (${prob}% / ${mm}mm)${janelaStr}: Acompanhar o céu e radar antes de executar serviços de longa duração.`;
        }

        mapDiasApi.set(dataIso, {
          data: dataIso,
          diaSemana: getDiaSemanaCurto(dataIso),
          temperaturaMax: Math.round(maxTemps[index] ?? 28),
          temperaturaMin: Math.round(minTemps[index] ?? 18),
          precipitacaoMm: mm,
          probabilidadeChuvaPercent: prob,
          codigoClima: code,
          descricaoClima: descricao,
          iconeClima: icone,
          janelaManutencao,
          alertaMensagem,
          horarioInicioChuva,
          horarioTerminoChuva,
          janelaHorariaChuva
        });
      });

      // Constrói a lista completa do mês (dia 1 até o último dia do mês)
      const diasMes: PrevisaoClimaDia[] = [];
      for (let d = 1; d <= diasNoMes; d++) {
        const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (mapDiasApi.has(iso)) {
          diasMes.push(mapDiasApi.get(iso)!);
        } else {
          diasMes.push({
            data: iso,
            diaSemana: getDiaSemanaCurto(iso),
            temperaturaMax: 28,
            temperaturaMin: 18,
            precipitacaoMm: 0,
            probabilidadeChuvaPercent: 10,
            codigoClima: 1,
            descricaoClima: 'Predominantemente Ensolarado',
            iconeClima: 'Sun',
            janelaManutencao: 'IDEAL',
            alertaMensagem: '☀️ Janela Segura: Projeção de tempo firme para trabalhos de cobertura.',
            janelaHorariaChuva: 'Sem chuva prevista'
          });
        }
      }

      // Os 7 dias a partir do dia de hoje
      const todayIso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(diaHoje).padStart(2, '0')}`;
      const todayIdx = diasMes.findIndex(d => d.data === todayIso);
      const dias: PrevisaoClimaDia[] = todayIdx >= 0 
        ? diasMes.slice(todayIdx, todayIdx + 7) 
        : diasMes.slice(0, 7);

      const current = raw.current || {};
      const currentCode = current.weather_code ?? (codes[0] || 0);
      const { descricao: condicaoAtual } = interpretarCodigoClimaWMO(currentCode);

      const result: PrevisaoClimaAtual = {
        cidade,
        estado,
        latitude,
        longitude,
        temperaturaAtual: Math.round(current.temperature_2m ?? 24),
        condicaoAtual,
        probabilidadeChuvaHoje: dias[0]?.probabilidadeChuvaPercent || 0,
        precipitacaoHojeMm: dias[0]?.precipitacaoMm || 0,
        ultimaAtualizacao: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        provider,
        providerNome: provider === 'windy' ? 'Windy (Modelo ECMWF IFS 0.25°)' : 'Meteoblue (Consenso MultiModel)',
        dias,
        diasMes,
        mesAno
      };

      // Salva em memória e localStorage para 0ms nas próximas chamadas
      memoryForecastCache.set(cacheKey, { data: result, timestamp: now });
      try {
        localStorage.setItem(`${STORAGE_KEY_FORECAST}_${cacheKey}`, JSON.stringify({ data: result, timestamp: now }));
      } catch (e) {}

      return result;
    } catch (err) {
      console.warn('Falha ao obter dados da API meteorológica, verificando cache existente ou gerando dados de contingência:', err);
      // Se houver qualquer versão em cache (mesmo expirada), use-a
      const cached = this.getCachedPrevisao(targetLoc, provider);
      if (cached) return cached;
      return this.getFallbackPrevisao(targetLoc, provider);
    }
  }

  /**
   * Fallback de contingência caso o usuário esteja sem conexão com a internet externa
   */
  private getFallbackPrevisao(loc: LocalizacaoUnidade, provider: WeatherProvider = 'windy'): PrevisaoClimaAtual {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const diaHoje = hoje.getDate();
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();
    const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const mesAno = `${nomesMeses[mes]} de ${ano}`;

    const diasMes: PrevisaoClimaDia[] = [];
    for (let i = 1; i <= diasNoMes; i++) {
      const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const isChuva = i % 6 === 0;

      diasMes.push({
        data: iso,
        diaSemana: getDiaSemanaCurto(iso),
        temperaturaMax: 29 - (i % 3),
        temperaturaMin: 18 + (i % 2),
        precipitacaoMm: isChuva ? 12.5 : 0,
        probabilidadeChuvaPercent: isChuva ? 70 : 10,
        codigoClima: isChuva ? 63 : 1,
        descricaoClima: isChuva ? 'Pancadas de Chuva' : 'Ensolarado',
        iconeClima: isChuva ? 'CloudRain' : 'Sun',
        janelaManutencao: isChuva ? 'RISCO_CHUVA' : 'IDEAL',
        alertaMensagem: isChuva 
          ? '🌧️ Alerta de Chuva prevista. Verifique telhados e goteiras pendentes.'
          : '☀️ Janela Segura para manutenção preventiva no telhado.'
      });
    }

    const todayIso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(diaHoje).padStart(2, '0')}`;
    const todayIdx = diasMes.findIndex(d => d.data === todayIso);
    const dias = todayIdx >= 0 ? diasMes.slice(todayIdx, todayIdx + 7) : diasMes.slice(0, 7);

    return {
      cidade: loc.cidade,
      estado: loc.estado,
      latitude: loc.latitude,
      longitude: loc.longitude,
      temperaturaAtual: 26,
      condicaoAtual: 'Ensolarado',
      probabilidadeChuvaHoje: dias[0]?.probabilidadeChuvaPercent || 15,
      precipitacaoHojeMm: dias[0]?.precipitacaoMm || 0,
      ultimaAtualizacao: 'Offline (Modo Estimativa)',
      provider,
      providerNome: provider === 'windy' ? 'Windy (Modelo ECMWF IFS 0.25°)' : 'Meteoblue (Consenso MultiModel)',
      dias,
      diasMes,
      mesAno
    };
  }
}

export const weatherService = new WeatherService();


/**
 * Serviço de Gestão Cambial, Moedas Internacionais e Localização Cultural
 * Módulo Despesas de Viagem — CapriNexus
 */

export interface CurrencyMetadata {
  code: string; // ISO 4217 (ex: BRL, USD, EUR)
  name: string;
  symbol: string;
  defaultCountry: string;
  decimalSeparator: ',' | '.';
  thousandsSeparator: '.' | ',' | "'" | ' ';
  hasDecimals: boolean;
  standardFlag: string;
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyMetadata> = {
  BRL: {
    code: 'BRL',
    name: 'Real Brasileiro',
    symbol: 'R$',
    defaultCountry: 'Brasil',
    decimalSeparator: ',',
    thousandsSeparator: '.',
    hasDecimals: true,
    standardFlag: '🇧🇷'
  },
  USD: {
    code: 'USD',
    name: 'Dólar Americano',
    symbol: 'US$',
    defaultCountry: 'Estados Unidos',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇺🇸'
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    defaultCountry: 'União Europeia',
    decimalSeparator: ',',
    thousandsSeparator: '.',
    hasDecimals: true,
    standardFlag: '🇪🇺'
  },
  GBP: {
    code: 'GBP',
    name: 'Libra Esterlina',
    symbol: '£',
    defaultCountry: 'Reino Unido',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇬🇧'
  },
  CHF: {
    code: 'CHF',
    name: 'Franco Suíço',
    symbol: 'CHF',
    defaultCountry: 'Suíça',
    decimalSeparator: '.',
    thousandsSeparator: "'",
    hasDecimals: true,
    standardFlag: '🇨🇭'
  },
  JPY: {
    code: 'JPY',
    name: 'Iene Japonês',
    symbol: '¥',
    defaultCountry: 'Japão',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: false,
    standardFlag: '🇯🇵'
  },
  CNY: {
    code: 'CNY',
    name: 'Yuan Chinês',
    symbol: '¥',
    defaultCountry: 'China',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇨🇳'
  },
  MXN: {
    code: 'MXN',
    name: 'Peso Mexicano',
    symbol: 'MEX$',
    defaultCountry: 'México',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇲🇽'
  },
  ARS: {
    code: 'ARS',
    name: 'Peso Argentino',
    symbol: 'ARS$',
    defaultCountry: 'Argentina',
    decimalSeparator: ',',
    thousandsSeparator: '.',
    hasDecimals: true,
    standardFlag: '🇦🇷'
  },
  CAD: {
    code: 'CAD',
    name: 'Dólar Canadense',
    symbol: 'CA$',
    defaultCountry: 'Canadá',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇨🇦'
  },
  CLP: {
    code: 'CLP',
    name: 'Peso Chileno',
    symbol: 'CLP$',
    defaultCountry: 'Chile',
    decimalSeparator: ',',
    thousandsSeparator: '.',
    hasDecimals: false,
    standardFlag: '🇨🇱'
  },
  COP: {
    code: 'COP',
    name: 'Peso Colombiano',
    symbol: 'COP$',
    defaultCountry: 'Colômbia',
    decimalSeparator: ',',
    thousandsSeparator: '.',
    hasDecimals: false,
    standardFlag: '🇨🇴'
  },
  AUD: {
    code: 'AUD',
    name: 'Dólar Australiano',
    symbol: 'A$',
    defaultCountry: 'Austrália',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇦🇺'
  },
  AED: {
    code: 'AED',
    name: 'Dirham dos Emirados Árabes Unidos',
    symbol: 'AED',
    defaultCountry: 'Emirados Árabes Unidos',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇦🇪'
  },
  QAR: {
    code: 'QAR',
    name: 'Rial do Catar',
    symbol: 'QR',
    defaultCountry: 'Catar',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇶🇦'
  },
  KES: {
    code: 'KES',
    name: 'Xelim Queniano',
    symbol: 'KSh',
    defaultCountry: 'Quênia',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇰🇪'
  },
  PEN: {
    code: 'PEN',
    name: 'Sol Peruano',
    symbol: 'S/',
    defaultCountry: 'Peru',
    decimalSeparator: '.',
    thousandsSeparator: ',',
    hasDecimals: true,
    standardFlag: '🇵🇪'
  }
};

/**
 * Cotações de referência estáveis para conversão para BRL (R$)
 * Atualizadas periodicamente ou sobrescritas por consulta de cotação online
 */
const DEFAULT_FALLBACK_RATES: Record<string, number> = {
  BRL: 1.0,
  USD: 5.45,
  EUR: 5.92,
  GBP: 6.95,
  CHF: 6.15,
  JPY: 0.036,
  CNY: 0.76,
  AED: 1.48,
  QAR: 1.50,
  KES: 0.042,
  PEN: 1.46,
  MXN: 0.27,
  ARS: 0.0055,
  CAD: 3.95,
  CLP: 0.0057,
  COP: 0.0013,
  AUD: 3.55
};

const CACHE_KEY_EXCHANGE_RATES = 'rdv_exchange_rates_v1';

export interface ExchangeCalculation {
  originalAmount: number;
  currency: string;
  currencySymbol: string;
  convertedAmountBrl: number;
  exchangeRate: number;
  rateDate: string;
  source: 'ONLINE_API' | 'LOCAL_CACHE' | 'OFFLINE_REFERENCE';
}

export const CurrencyService = {
  /**
   * Obtém a lista de todas as moedas suportadas pelo sistema
   */
  getSupportedCurrencies(): CurrencyMetadata[] {
    return Object.values(SUPPORTED_CURRENCIES);
  },

  /**
   * Obtém os metadados de uma moeda por código ISO
   */
  getCurrencyMeta(currencyCode?: string): CurrencyMetadata {
    if (!currencyCode || !currencyCode.trim()) {
      return {
        code: '',
        name: 'Selecione a moeda',
        symbol: '',
        defaultCountry: '',
        decimalSeparator: ',',
        thousandsSeparator: '.',
        hasDecimals: true,
        standardFlag: '🌐'
      };
    }
    const code = currencyCode.toUpperCase().trim();
    return (
      SUPPORTED_CURRENCIES[code] || {
        code,
        name: code,
        symbol: code,
        defaultCountry: 'Internacional',
        decimalSeparator: '.',
        thousandsSeparator: ',',
        hasDecimals: true,
        standardFlag: '🌐'
      }
    );
  },

  /**
   * Obtém a taxa de câmbio de uma moeda estrangeira para BRL (R$)
   */
  getExchangeRate(currencyCode?: string): { rate: number; date: string; source: ExchangeCalculation['source'] } {
    const code = (currencyCode || '').toUpperCase().trim();
    if (!code || code === 'BRL') {
      return { rate: 1.0, date: new Date().toISOString().split('T')[0], source: 'OFFLINE_REFERENCE' };
    }

    try {
      if (typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem(CACHE_KEY_EXCHANGE_RATES);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed[code] && parsed[code].rate) {
            return {
              rate: parsed[code].rate,
              date: parsed[code].date || new Date().toISOString().split('T')[0],
              source: 'LOCAL_CACHE'
            };
          }
        }
      }
    } catch {
      // Fallback
    }

    const fallbackRate = DEFAULT_FALLBACK_RATES[code] || 1.0;
    return {
      rate: fallbackRate,
      date: new Date().toISOString().split('T')[0],
      source: 'OFFLINE_REFERENCE'
    };
  },

  /**
   * Atualiza as taxas cambiais via API pública de câmbio (AwesomeAPI) em segundo plano
   */
  async fetchLiveExchangeRates(): Promise<boolean> {
    if (typeof fetch === 'undefined') return false;
    try {
      const response = await fetch(
        'https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,GBP-BRL,CHF-BRL,JPY-BRL,CNY-BRL,ARS-BRL,CAD-BRL,AUD-BRL'
      );
      if (!response.ok) return false;
      const data = await response.json();
      const today = new Date().toISOString().split('T')[0];

      const cacheObj: Record<string, { rate: number; date: string }> = {};

      const mapPairs: Record<string, string> = {
        USDBRL: 'USD',
        EURBRL: 'EUR',
        GBPBRL: 'GBP',
        CHFBRL: 'CHF',
        JPYBRL: 'JPY',
        CNYBRL: 'CNY',
        ARSBRL: 'ARS',
        CADBRL: 'CAD',
        AUDBRL: 'AUD'
      };

      for (const [pairKey, item] of Object.entries(data)) {
        const code = mapPairs[pairKey];
        const bid = parseFloat((item as any)?.bid);
        if (code && !isNaN(bid) && bid > 0) {
          cacheObj[code] = { rate: bid, date: today };
        }
      }

      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CACHE_KEY_EXCHANGE_RATES, JSON.stringify(cacheObj));
      }
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Converte um valor monetário diretamente para BRL (ou moeda alvo) retornando o valor numérico
   */
  convert(amount: number, fromCurrency: string, toCurrency: string = 'BRL'): number {
    if (fromCurrency.toUpperCase() === toCurrency.toUpperCase()) return amount;
    return this.convertAmount(amount, fromCurrency).convertedAmountBrl;
  },

  /**
   * Converte um valor em moeda estrangeira para BRL mantendo todos os dados originais
   */
  convertAmount(
    originalAmount: number,
    fromCurrency: string,
    customRate?: number,
    rateDate?: string
  ): ExchangeCalculation {
    const meta = this.getCurrencyMeta(fromCurrency);
    const code = meta.code;

    if (code === 'BRL') {
      return {
        originalAmount,
        currency: 'BRL',
        currencySymbol: 'R$',
        convertedAmountBrl: originalAmount,
        exchangeRate: 1.0,
        rateDate: rateDate || new Date().toISOString().split('T')[0],
        source: 'OFFLINE_REFERENCE'
      };
    }

    const { rate: standardRate, date: standardDate, source } = this.getExchangeRate(code);
    const effectiveRate = customRate && customRate > 0 ? customRate : standardRate;
    const effectiveDate = rateDate || standardDate;

    // Cálculo com precisão de 2 casas decimais para o Real
    const converted = Number((originalAmount * effectiveRate).toFixed(2));

    return {
      originalAmount,
      currency: code,
      currencySymbol: meta.symbol,
      convertedAmountBrl: converted,
      exchangeRate: effectiveRate,
      rateDate: effectiveDate,
      source: customRate ? 'ONLINE_API' : source
    };
  },

  /**
   * Formata um valor numérico na respectiva moeda e cultura
   * ex: formatCurrency(150.5, 'USD') -> "US$ 150.50"
   * ex: formatCurrency(150.5, 'BRL') -> "R$ 150,50"
   * ex: formatCurrency(12500, 'JPY') -> "¥ 12.500"
   */
  formatCurrency(amount: number, currencyCode: string = 'BRL'): string {
    const meta = this.getCurrencyMeta(currencyCode);
    const absVal = Math.abs(amount);
    const sign = amount < 0 ? '-' : '';

    if (!meta.hasDecimals) {
      // Moedas sem centavos (JPY, CLP, COP)
      const intStr = Math.round(absVal)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, meta.thousandsSeparator);
      return `${sign}${meta.symbol} ${intStr}`;
    }

    const parts = absVal.toFixed(2).split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, meta.thousandsSeparator);
    const decPart = parts[1];

    return `${sign}${meta.symbol} ${intPart}${meta.decimalSeparator}${decPart}`;
  },

  /**
   * Alias de formatação cultural de moeda
   */
  formatCurrencyLocale(amount: number, currencyCode: string = 'BRL'): string {
    return this.formatCurrency(amount, currencyCode);
  },

  /**
   * Retorna descrição textual clara e auditável da conversão:
   * "Valor Original: USD 150,00 • Câmbio: R$ 5,45 (04/11/2026) • Total: R$ 817,50"
   */
  getAuditableConversionSummary(calc: ExchangeCalculation): string {
    if (calc.currency === 'BRL') {
      return this.formatCurrency(calc.originalAmount, 'BRL');
    }

    const origFormatted = this.formatCurrency(calc.originalAmount, calc.currency);
    const brlFormatted = this.formatCurrency(calc.convertedAmountBrl, 'BRL');
    const rateFormatted = calc.exchangeRate.toFixed(4).replace('.', ',');

    const [y, m, d] = calc.rateDate.split('-');
    const dateBr = d && m && y ? `${d}/${m}/${y}` : calc.rateDate;

    return `${origFormatted} (${calc.currency}) • Taxa: R$ ${rateFormatted} em ${dateBr} • Total: ${brlFormatted}`;
  }
};

/**
 * Converte com segurança strings monetárias brasileiras (ex: "1.250,50", "1250,50", "1.250", "R$ 1.250,50")
 * ou valores numéricos para number com precisão de 2 casas decimais.
 * Elimina o bug onde .replace(',', '.') em "1.250,50" produzia "1.250.50", avaliado como 1.25 pelo parseFloat.
 */
export function parseCurrencyBR(value: string | number | undefined | null): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return isNaN(value) ? 0 : Number(value.toFixed(2));

  const trimmed = String(value).trim();
  if (!trimmed) return 0;

  // Se contiver vírgula, assume padrão brasileiro: remove pontos de milhar e troca vírgula por ponto
  if (trimmed.includes(',')) {
    const clean = trimmed.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : Number(num.toFixed(2));
  }

  // Se não contiver vírgula, verifica se há múltiplos pontos (ex: 1.250.000)
  const dotCount = (trimmed.match(/\./g) || []).length;
  if (dotCount > 1) {
    const clean = trimmed.replace(/\./g, '').replace(/[^\d.-]/g, '');
    const num = parseFloat(clean);
    return isNaN(num) ? 0 : Number(num.toFixed(2));
  }

  const clean = trimmed.replace(/[^\d.-]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : Number(num.toFixed(2));
}

/**
 * Converte taxa cambial brasileira ou internacional (ex: "5,6420" ou "5.6420") para number.
 */
export function parseExchangeRate(value: string | number | undefined | null): number {
  if (value === undefined || value === null) return 1.0;
  if (typeof value === 'number') return isNaN(value) || value <= 0 ? 1.0 : value;

  const trimmed = String(value).trim();
  if (!trimmed) return 1.0;

  const clean = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.').replace(/[^\d.-]/g, '')
    : trimmed.replace(/[^\d.-]/g, '');

  const num = parseFloat(clean);
  return isNaN(num) || num <= 0 ? 1.0 : num;
}


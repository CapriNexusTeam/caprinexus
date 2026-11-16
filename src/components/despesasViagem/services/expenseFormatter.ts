// src/components/despesasViagem/services/expenseFormatter.ts
/**
 * Utilitário Oficial de Formatação Monetária e Internacionalização
 * Módulo Despesas de Viagem — Caprinexus
 * 
 * Preserva o valor original na moeda da nota fiscal sem conversão automática confusa.
 * Suporta formatos regionais oficiais:
 * - Português brasileiro: R$ 1.250,90
 * - Inglês: US$ 1,250.90
 * - Japonês: ¥ 4.200 (sem decimais espúrios)
 * - Euro / Espanha: 1.250,90 €
 */

import { Expense } from '../types/rdv';
import { CurrencyService } from './currencyService';

/**
 * Formata um valor numérico estritamente de acordo com as regras oficiais do país e da moeda
 */
export function formatCurrencyAmount(amount: number | undefined | null, currency: string = 'BRL'): string {
  const num = typeof amount === 'number' && !isNaN(amount) ? amount : 0;
  const cur = (currency || 'BRL').toUpperCase().trim();

  switch (cur) {
    case 'JPY': {
      // Iene japonês não utiliza casas decimais no consumo diário
      const intVal = Math.round(num);
      // Padrão com separador de milhar por ponto ou vírgula
      const formatted = intVal.toLocaleString('ja-JP');
      return `¥ ${formatted}`;
    }
    case 'USD': {
      const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `US$ ${formatted}`;
    }
    case 'EUR': {
      const formatted = num.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `€ ${formatted}`;
    }
    case 'GBP': {
      const formatted = num.toLocaleString('en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `£ ${formatted}`;
    }
    case 'CHF': {
      const formatted = num.toLocaleString('de-CH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `CHF ${formatted}`;
    }
    case 'AED': {
      const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `AED ${formatted}`;
    }
    case 'QAR': {
      const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `QR ${formatted}`;
    }
    case 'KES': {
      const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `KSh ${formatted}`;
    }
    case 'PEN': {
      const formatted = num.toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `S/ ${formatted}`;
    }
    case 'CNY': {
      const formatted = num.toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `¥ ${formatted}`;
    }
    case 'BRL':
    default: {
      const formatted = num.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
      return `R$ ${formatted}`;
    }
  }
}

export interface ExpenseDisplayValues {
  primary: string;
  secondary?: string;
  nominalAmount: number;
  currency: string;
  currencySymbol: string;
  isForeign: boolean;
  rateInfo?: string;
  receiptDisplay?: string;
  receiptNominal?: number;
  receiptCurrency?: string;
}

/**
 * Extrai os valores formatados para exibição da despesa na lista, formulários e auditoria
 */
export function getExpenseDisplayValues(expense: Partial<Expense>): ExpenseDisplayValues {
  const cur = (expense.currency || 'BRL').toUpperCase();
  const isForeign = cur !== 'BRL';
  const meta = CurrencyService.getCurrencyMeta(cur);

  // Valor nominal na moeda da nota
  const nominal = (expense.originalAmount && expense.originalAmount > 0)
    ? expense.originalAmount
    : (expense.totalAmount && expense.totalAmount > 0 ? expense.totalAmount : 0);

  const primary = formatCurrencyAmount(nominal, cur);

  let secondary: string | undefined;
  let rateInfo: string | undefined;

  if (isForeign) {
    const rate = expense.exchangeRate || CurrencyService.getExchangeRate(cur).rate;
    const converted = (expense.convertedAmountBrl && expense.convertedAmountBrl > 0)
      ? expense.convertedAmountBrl
      : Number((nominal * rate).toFixed(2));

    secondary = `(~ R$ ${converted.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;
    rateInfo = `Câmbio: R$ ${rate.toFixed(4)}${expense.exchangeRateDate ? ` (${expense.exchangeRateDate})` : ''}`;
  }

  const receiptNominal = expense.receiptAmount && expense.receiptAmount > 0 ? expense.receiptAmount : undefined;
  const receiptCur = expense.receiptCurrency ? expense.receiptCurrency.toUpperCase().trim() : undefined;
  const receiptDisplay = receiptCur && receiptNominal
    ? `Nota: ${formatCurrencyAmount(receiptNominal, receiptCur)}`
    : undefined;

  return {
    primary,
    secondary,
    nominalAmount: nominal,
    currency: cur,
    currencySymbol: expense.currencySymbol || meta.symbol,
    isForeign,
    rateInfo,
    receiptDisplay,
    receiptNominal,
    receiptCurrency: receiptCur
  };
}

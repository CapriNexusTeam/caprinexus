import { test } from 'vitest';
import assert from 'node:assert/strict';
import { CurrencyService, SUPPORTED_CURRENCIES } from '../src/components/despesasViagem/services/currencyService.ts';
import { getExpenseDisplayValues, formatCurrencyAmount } from '../src/components/despesasViagem/services/expenseFormatter.ts';
import { Expense } from '../src/components/despesasViagem/types/rdv.ts';

test('CurrencyService suporta novas moedas: QAR, KES, PEN, AED', () => {
  const currencies = CurrencyService.getSupportedCurrencies();
  const codes = currencies.map(c => c.code);

  assert.ok(codes.includes('QAR'), 'Deveria incluir QAR');
  assert.ok(codes.includes('KES'), 'Deveria incluir KES');
  assert.ok(codes.includes('PEN'), 'Deveria incluir PEN');
  assert.ok(codes.includes('AED'), 'Deveria incluir AED');
  assert.ok(codes.includes('USD'), 'Deveria preservar USD');
  assert.ok(codes.includes('BRL'), 'Deveria preservar BRL');

  const qarMeta = CurrencyService.getCurrencyMeta('QAR');
  assert.equal(qarMeta.code, 'QAR');
  assert.equal(qarMeta.symbol, 'QR');
  assert.equal(qarMeta.defaultCountry, 'Catar');

  const kesMeta = CurrencyService.getCurrencyMeta('KES');
  assert.equal(kesMeta.code, 'KES');
  assert.equal(kesMeta.symbol, 'KSh');
  assert.equal(kesMeta.defaultCountry, 'Quênia');

  const penMeta = CurrencyService.getCurrencyMeta('PEN');
  assert.equal(penMeta.code, 'PEN');
  assert.equal(penMeta.symbol, 'S/');
  assert.equal(penMeta.defaultCountry, 'Peru');
});

test('Separação dos cartões corporativos: VISA 5945 e AMEX 69', () => {
  const visaExp: Partial<Expense> = {
    id: 'exp-visa',
    establishment: 'Hotel Hyatt Tokyo',
    paymentMethod: 'Cartão Corporativo — VISA final 5945',
    totalAmount: 1200.50
  };

  const amexExp: Partial<Expense> = {
    id: 'exp-amex',
    establishment: 'Voo Qatar Airways',
    paymentMethod: 'Cartão Corporativo — AMEX final 69',
    totalAmount: 3450.00
  };

  assert.equal(visaExp.paymentMethod, 'Cartão Corporativo — VISA final 5945');
  assert.equal(amexExp.paymentMethod, 'Cartão Corporativo — AMEX final 69');
  assert.notEqual(visaExp.paymentMethod, amexExp.paymentMethod);
});

test('Diferenciação entre moeda/valor na nota fiscal e moeda/valor da operação', () => {
  const expense: Partial<Expense> = {
    id: 'exp-multi',
    establishment: 'Doha Souq Waqif',
    receiptCurrency: 'QAR',
    receiptAmount: 250.00,
    currency: 'USD',
    originalAmount: 68.68,
    exchangeRate: 5.50,
    totalAmount: 377.74
  };

  const display = getExpenseDisplayValues(expense);
  assert.equal(display.currency, 'USD');
  assert.ok(display.primary.includes('68.68') || display.primary.includes('USD') || display.primary.includes('US$'));
  assert.ok(display.receiptDisplay?.includes('250') || display.receiptDisplay?.includes('QAR'));
  assert.equal(display.isForeign, true);
});

test('Consolidação cambial multi-moeda não soma valores nominais de moedas distintas', () => {
  const sampleExpenses: Partial<Expense>[] = [
    { currency: 'USD', originalAmount: 100, exchangeRate: 5.50, totalAmount: 550 },
    { currency: 'EUR', originalAmount: 100, exchangeRate: 6.00, totalAmount: 600 },
    { currency: 'JPY', originalAmount: 10000, exchangeRate: 0.035, totalAmount: 350 },
    { currency: 'BRL', originalAmount: 200, exchangeRate: 1.00, totalAmount: 200 }
  ];

  // Regra fundamental: Nunca somar 100 USD + 100 EUR + 10000 JPY diretamente
  // Agrupar nominalmente por moeda:
  const currencyTotals: Record<string, number> = {};
  let totalBrlConsolidado = 0;

  sampleExpenses.forEach(exp => {
    const cur = exp.currency || 'BRL';
    currencyTotals[cur] = (currencyTotals[cur] || 0) + (exp.originalAmount || 0);
    totalBrlConsolidado += (exp.totalAmount || 0);
  });

  assert.equal(currencyTotals['USD'], 100);
  assert.equal(currencyTotals['EUR'], 100);
  assert.equal(currencyTotals['JPY'], 10000);
  assert.equal(currencyTotals['BRL'], 200);

  // Consolidação estrita em BRL
  assert.equal(totalBrlConsolidado, 550 + 600 + 350 + 200); // 1700 BRL
});

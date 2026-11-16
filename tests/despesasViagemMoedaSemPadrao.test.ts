import { describe, it } from 'node:test';
import assert from 'node:assert';
import { CurrencyService } from '../src/components/despesasViagem/services/currencyService.js';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService.js';
import { validateExtractedReceipt } from '../src/components/despesasViagem/services/receiptScanner.js';

describe('Auditoria Rigorosa — Eliminação Definitiva de Moeda Padrão (Sem JPY automático)', () => {
  it('1. CurrencyService.getCurrencyMeta lida com string vazia retornando símbolo vazio e instrução de seleção', () => {
    const emptyMeta = CurrencyService.getCurrencyMeta('');
    assert.strictEqual(emptyMeta.code, '');
    assert.strictEqual(emptyMeta.symbol, '');
    assert.strictEqual(emptyMeta.name, 'Selecione a moeda');

    const undefinedMeta = CurrencyService.getCurrencyMeta(undefined as any);
    assert.strictEqual(undefinedMeta.code, '');
    assert.strictEqual(undefinedMeta.symbol, '');
    assert.strictEqual(undefinedMeta.name, 'Selecione a moeda');
  });

  it('2. CurrencyService.getExchangeRate com moeda vazia retorna taxa neutra 1.0 sem erro', () => {
    const rateInfo = CurrencyService.getExchangeRate('');
    assert.strictEqual(rateInfo.rate, 1.0);
    assert.strictEqual(rateInfo.source, 'OFFLINE_REFERENCE');
  });

  it('3. Nota Fiscal brasileira com R$ ou BRL identifica BRL com precisão', () => {
    const text = `
      POSTO DE COMBUSTIVEIS GRAAL LTDA
      CNPJ: 01.234.567/0001-89
      Data: 10/11/2026 14:32:00
      CUPOM FISCAL ELETRONICO - SAT
      TOTAL R$ 185,50
      VALOR A PAGAR R$ 185,50
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, 'BRL');
    assert.strictEqual(res.totalAmount, 185.50);
  });

  it('4. Nota Fiscal internacional em Dólar com US$ ou USD identifica USD', () => {
    const text = `
      STARBUCKS COFFEE #10492
      SEATTLE, WA - USA
      TAX ID: 91-1234567
      09/25/2026 08:45 AM
      SUBTOTAL: US$ 14.20
      TOTAL AMOUNT: USD 14.20
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, 'USD');
    assert.strictEqual(res.totalAmount, 14.20);
  });

  it('5. Nota Fiscal em Euro com símbolo € ou EUR identifica EUR', () => {
    const text = `
      CAFE DE FLORE
      172 BD SAINT-GERMAIN 75006 PARIS
      TVA: FR 12 345678901
      14/10/2026 16:30
      TOTAL TTC: 24,50 €
      PAIEMENT CARTE: 24,50 EUR
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, 'EUR');
    assert.strictEqual(res.totalAmount, 24.50);
  });

  it('6. Comprovante japonês com JPY ou caracteres de Iene identifica JPY', () => {
    const text = `
      ローソン 渋谷一丁目店
      電話: 03-1234-5678
      登録番号: T1234567890123
      2026年10月05日 19:22
      お買上点数 3点
      小計 ¥ 1,480
      合計 (税込) 1,480 円
      お預り ¥ 2,000
      お釣り ¥ 520
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, 'JPY');
    assert.strictEqual(res.totalAmount, 1480);
  });

  it('7. REGRA "SE NÃO SOUBER, NÃO ESCOLHER": Símbolo ambíguo $ sozinho NÃO deve escolher moeda', () => {
    const text = `
      INVOICE #9821
      DATE: 2026-10-12
      SERVICES RENDERED
      TOTAL: $ 500.00
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, '', 'Símbolo $ isolado não pode definir USD nem BRL automaticamente');
    assert.strictEqual(res.totalAmount, 500.00);
  });

  it('8. REGRA "SE NÃO SOUBER, NÃO ESCOLHER": Documento sem qualquer indicação de moeda deixa o campo vazio', () => {
    const text = `
      RECIBO DE PAGAMENTO
      REFERENTE A SERVICOS TECNICOS
      DATA: 15/10/2026
      VALOR TOTAL: 350,00
      RECEBI DE CAPRINEXUS O VALOR ACIMA
    `;
    const res = extractFiscalFieldsFromText(text);
    assert.strictEqual(res.currency, '', 'Documento sem símbolo de moeda deve deixar currency vazio ""');
    assert.strictEqual(res.totalAmount, 350.00);
  });

  it('9. Auditoria de Validação: Moeda vazia não bloqueia extração mas adiciona instrução clara de revisão', () => {
    const extractedData: any = {
      establishment: 'Restaurante Sem Moeda',
      totalAmount: 120.00,
      currency: '', // Vazio
      date: '2026-10-15',
      confidence: { overall: 0.85 }
    };
    const summary = validateExtractedReceipt(extractedData);
    assert.strictEqual(summary.unidentifiedFields.some(f => f.key === 'currency'), true);
    assert.strictEqual(summary.fieldsRequiringReview.some(f => f.key === 'currency'), true);
  });

  it('10. RDV com destino "Japão" NÃO força moeda JPY em nota fiscal brasileira ou sem moeda', () => {
    // Simulando que o usuário está numa viagem para o Japão mas enviou recibo de Uber em R$ no aeroporto GRU
    const uberText = `
      UBER DO BRASIL TECNOLOGIA LTDA
      CNPJ: 17.895.646/0001-87
      Viagem para Aeroporto Internacional de Guarulhos
      12/10/2026 05:15
      Valor Total: R$ 94,80
    `;
    const res = extractFiscalFieldsFromText(uberText);
    assert.strictEqual(res.currency, 'BRL', 'Recibo nacional em viagem ao Japão deve ser identificado como BRL, nunca JPY');
    assert.strictEqual(res.totalAmount, 94.80);
  });
});

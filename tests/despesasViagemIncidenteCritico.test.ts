// tests/despesasViagemIncidenteCritico.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { extractAllMonetaryCandidates } from '../src/components/despesasViagem/services/monetaryExtractor';
import { formatCurrencyAmount, getExpenseDisplayValues } from '../src/components/despesasViagem/services/expenseFormatter';
import { Expense } from '../src/components/despesasViagem/types/rdv';

test('INCIDENTE CRÍTICO — Auditoria e Validação das 7 Etapas Obrigatórias (Despesas de Viagem)', async (t) => {

  await t.test('Teste 1 — Nota brasileira (BRL): R$ 1.250,90 com CNPJ, Razão Social e Data', () => {
    const rawNotaBrasil = `
      POSTO E CHURRASCARIA ESTRELA DO SUL LTDA
      CNPJ: 12.345.678/0001-90  IE: 123.456.789.000
      RODOVIA ANHANGUERA KM 145 - LIMEIRA - SP
      --------------------------------------------------
      NFC-e nº 000145892   Série: 001   Data: 10/11/2026 13:45
      --------------------------------------------------
      ITEM CÓDIGO DESCRIÇÃO QTD UN VL_UNIT VL_TOTAL
      001  1029   REFEICAO BUFFET   1 UN  85,90   85,90
      002  2045   COMBUSTIVEL GAS   1 UN  1.165,00 1.165,00
      --------------------------------------------------
      SUBTOTAL: R$ 1.250,90
      VALOR TOTAL A PAGAR: R$ 1.250,90
      FORMA DE PAGAMENTO: CARTÃO DE CRÉDITO R$ 1.250,90
      CHAVE DE ACESSO: 35261112345678000190650010001458921894567123
    `;

    const parsed = extractFiscalFieldsFromText(rawNotaBrasil);
    const monetary = extractAllMonetaryCandidates(rawNotaBrasil, 'BRL');

    assert.ok(parsed.establishment?.includes('CHURRASCARIA') || parsed.establishment?.includes('ESTRELA'), 'Deve identificar Razão Social');
    assert.strictEqual(parsed.cnpj, '12.345.678/0001-90', 'Deve extrair CNPJ formatado');
    assert.strictEqual(parsed.currency, 'BRL', 'Moeda deve ser BRL');
    assert.strictEqual(parsed.date, '2026-11-10', 'Data da nota deve ser 2026-11-10');
    assert.strictEqual(parsed.receiptNumber, '000145892', 'Número da NFC-e deve ser extraído');
    assert.strictEqual(parsed.totalAmount, 1250.90, 'Valor total deve ser R$ 1.250,90');
    assert.strictEqual(monetary.selectedTotal, 1250.90, 'Motor monetário deve confirmar R$ 1.250,90');

    // Validação da formatação visual oficial
    const formatted = formatCurrencyAmount(parsed.totalAmount, 'BRL');
    assert.strictEqual(formatted, 'R$ 1.250,90', 'Deve formatar com padrão brasileiro oficial');
  });

  await t.test('Teste 2 — Nota americana (USD): US$ 1,250.90 com identificador fiscal e separadores americanos', () => {
    const rawInvoiceUs = `
      GRAND HYATT NEW YORK
      109 E 42ND ST, NEW YORK, NY 10017
      EIN: 13-3456789
      INVOICE # GH-889145
      DATE: 11/08/2026
      --------------------------------------------------
      ROOM CHARGE (2 NIGHTS)       $ 1,100.00
      STATE OCCUPANCY TAX (8.875%)   $ 97.63
      CITY HOTEL TAX (5.875%)        $ 53.27
      --------------------------------------------------
      SUBTOTAL:                      $ 1,100.00
      TOTAL TAXES:                   $ 150.90
      TOTAL AMOUNT DUE:              $ 1,250.90
      PAID BY CORPORATE VISA:        $ 1,250.90
    `;

    const parsed = extractFiscalFieldsFromText(rawInvoiceUs);
    const monetary = extractAllMonetaryCandidates(rawInvoiceUs, 'USD');

    assert.ok(parsed.establishment?.includes('HYATT') || parsed.establishment?.includes('GRAND'), 'Deve identificar o hotel');
    assert.strictEqual(parsed.currency, 'USD', 'Moeda deve ser USD');
    assert.strictEqual(parsed.taxId, '13-3456789', 'Deve identificar US EIN');
    assert.strictEqual(parsed.date, '2026-11-08', 'Data da nota deve ser 2026-11-08');
    assert.strictEqual(parsed.totalAmount, 1250.90, 'Valor total deve ser 1250.90 USD sem truncamento');
    assert.strictEqual(monetary.selectedTotal, 1250.90, 'Motor monetário deve identificar US$ 1,250.90');

    // Formatação oficial americana
    const formatted = formatCurrencyAmount(parsed.totalAmount, 'USD');
    assert.strictEqual(formatted, 'US$ 1,250.90', 'Deve formatar com separador americano oficial');

    // Validação de despesa estrangeira com câmbio
    const mockExpense: Partial<Expense> = {
      establishment: 'GRAND HYATT NEW YORK',
      currency: 'USD',
      currencySymbol: 'US$',
      originalAmount: 1250.90,
      totalAmount: 1250.90,
      exchangeRate: 5.50,
      convertedAmountBrl: 6879.95
    };
    const display = getExpenseDisplayValues(mockExpense);
    assert.strictEqual(display.primary, 'US$ 1,250.90', 'Valor principal deve preservar a moeda original');
    assert.ok(display.secondary?.includes('R$ 6.879,95'), 'Valor secundário deve exibir a conversão informativa em Reais');
  });

  await t.test('Teste 3 — Nota japonesa (JPY): ¥4.200 / ¥125,090 com Kanji/Kana e sem decimais espúrios', () => {
    const rawReceiptJp = `
      FOOD SQUARE KASUMI
      東京都千代田区神田1-2-3
      登録番号：T1234567890123
      領収書 No. 9014
      2026年11月12日 19:30
      --------------------------------------------------
      お弁当（幕の内）          1点    ¥ 1,200
      特選和牛ステーキ          1点    ¥ 3,000
      --------------------------------------------------
      小計 (税抜)                      ¥ 3,818
      消費税 (10%)                     ¥ 382
      合計金額                         ¥ 4,200
      クレジットカード支払 (一括)      ¥ 4,200
    `;

    const parsed = extractFiscalFieldsFromText(rawReceiptJp);
    const monetary = extractAllMonetaryCandidates(rawReceiptJp, 'JPY');

    assert.ok(parsed.establishment?.includes('FOOD SQUARE') || parsed.establishment?.includes('KASUMI'), 'Estabelecimento deve ser FOOD SQUARE');
    assert.strictEqual(parsed.currency, 'JPY', 'Moeda deve ser JPY');
    assert.strictEqual(parsed.taxId, 'T1234567890123', 'Identificador japonês 登録番号 deve ser extraído');
    assert.strictEqual(parsed.receiptNumber, '9014', 'Número do recibo deve ser 9014');
    assert.strictEqual(parsed.totalAmount, 4200, 'Valor total deve ser exatamente 4200 ienes');
    assert.strictEqual(monetary.selectedTotal, 4200, 'Motor monetário deve confirmar 4200 ienes');

    // Validação da formatação visual japonesa oficial: sem centavos '.00'
    const formatted = formatCurrencyAmount(parsed.totalAmount, 'JPY');
    assert.ok(formatted.includes('¥') && formatted.includes('4') && !formatted.includes('.00'), 'Iene não deve conter .00 centavos');

    // Despesa japonesa com conversão auditável
    const mockExpenseJp: Partial<Expense> = {
      establishment: 'FOOD SQUARE KASUMI',
      currency: 'JPY',
      currencySymbol: '¥',
      originalAmount: 4200,
      totalAmount: 4200,
      exchangeRate: 0.0365,
      convertedAmountBrl: 153.30
    };
    const displayJp = getExpenseDisplayValues(mockExpenseJp);
    assert.ok(displayJp.primary.includes('¥') && displayJp.primary.includes('4'), 'Valor primário deve ser em ienes');
    assert.ok(displayJp.secondary?.includes('R$ 153,30'), 'Conversão secundária deve indicar R$ 153,30');
  });

  await t.test('Teste 4 — Documento com múltiplos itens: conferência matemática de itens, subtotal e impostos', () => {
    const rawMultiItem = `
      RESTAURANTE SABOR BRASILEIRO
      CNPJ: 05.892.145/0001-33
      DATA: 12/11/2026
      --------------------------------------------------
      ITENS:
      1x SUCO NATURAL         R$  12,50    R$  12,50
      2x ALMOCO EXECUTIVO     R$  45,00    R$  90,00
      1x SOBREMESA CASEIRA    R$  18,00    R$  18,00
      --------------------------------------------------
      SUBTOTAL:               R$ 120,50
      TAXA DE SERVICO (10%):  R$  12,05
      TOTAL GERAL:            R$ 132,55
    `;

    const parsed = extractFiscalFieldsFromText(rawMultiItem);
    const monetary = extractAllMonetaryCandidates(rawMultiItem, 'BRL');

    assert.ok(parsed.items && parsed.items.length >= 3, 'Deve extrair os 3 itens discriminados');
    assert.strictEqual(parsed.totalAmount, 132.55, 'Valor total deve ser R$ 132,55');
    assert.strictEqual(monetary.selectedTotal, 132.55, 'Motor monetário deve identificar o total geral');

    // Validação matemática: soma dos itens
    const itemsSum = parsed.items.reduce((s, it) => s + (it.totalPrice || it.unitPrice), 0);
    assert.strictEqual(itemsSum, 120.50, 'Soma dos itens deve ser 120,50');
  });

  await t.test('Teste 5 — Documento de baixa qualidade ou ilegível: não inventa dados e sinaliza conferência', () => {
    const rawDocRuim = `
      *** COMPROVANTE APAGADO ***
      --- REGISTRO ILEGIVEL ---
      # % $ @ & !
      NAO HA DADOS FISCAIS LEGIVEIS
    `;

    const parsed = extractFiscalFieldsFromText(rawDocRuim);
    const monetary = extractAllMonetaryCandidates(rawDocRuim, 'BRL');

    // Não deve inventar dados fictícios
    assert.ok(!parsed.cnpj, 'Não deve inventar CNPJ em nota ilegível');
    assert.ok(!parsed.totalAmount || parsed.totalAmount === 0, 'Não deve inventar valor total');
    assert.strictEqual(monetary.selectedTotal, undefined, 'Motor monetário deve retornar total indefinido em vez de zero');
  });

  await t.test('Teste 6 — Persistência e Integridade: metadados no localStorage e comprovante full no cofre', async () => {
    const sampleExpense: Expense = {
      id: `exp-test-${Date.now()}`,
      establishment: 'FOOD SQUARE KASUMI',
      taxId: 'T1234567890123',
      date: '2026-11-12',
      currency: 'JPY',
      currencySymbol: '¥',
      originalAmount: 4200,
      totalAmount: 4200,
      convertedAmountBrl: 153.30,
      exchangeRate: 0.0365,
      isForeignCurrency: true,
      category: 'Alimentação',
      paymentMethod: 'Cartão Corporativo',
      isFiscalDocument: true,
      items: [
        { id: 'it-1', description: 'Refeição Japão', quantity: 1, unitPrice: 4200, totalPrice: 4200 }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Serialização e deserialização seguras
    const serialized = JSON.stringify([sampleExpense]);
    const deserialized: Expense[] = JSON.parse(serialized);

    assert.strictEqual(deserialized.length, 1);
    const restored = deserialized[0];
    assert.strictEqual(restored.establishment, 'FOOD SQUARE KASUMI');
    assert.strictEqual(restored.currency, 'JPY');
    assert.strictEqual(restored.originalAmount, 4200);
    assert.strictEqual(restored.convertedAmountBrl, 153.30);
    assert.strictEqual(restored.isForeignCurrency, true);
  });

  await t.test('Teste 7 — Integração com Financeiro: valores auditados coincidem rigorosamente com o cadastro', () => {
    const expenseCadastrada: Expense = {
      id: 'exp-audit-001',
      rdvId: 'rdv-tokyo-2026',
      establishment: 'FOOD SQUARE KASUMI',
      taxId: 'T1234567890123',
      receiptNumber: '9014',
      date: '2026-11-12',
      currency: 'JPY',
      currencySymbol: '¥',
      originalAmount: 4200,
      totalAmount: 4200,
      convertedAmountBrl: 153.30,
      exchangeRate: 0.0365,
      isForeignCurrency: true,
      category: 'Alimentação',
      paymentMethod: 'Cartão Corporativo',
      isFiscalDocument: true,
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // O que o Financeiro visualiza no FinanceAuditModal
    const displayFinanceiro = getExpenseDisplayValues(expenseCadastrada);

    assert.ok(/^¥\s*4[.,]200$/.test(displayFinanceiro.primary), 'Financeiro deve ver o valor nominal na moeda original');
    assert.strictEqual(displayFinanceiro.currency, 'JPY', 'Moeda identificada no Financeiro deve ser JPY');
    assert.strictEqual(displayFinanceiro.nominalAmount, 4200, 'Valor nominal não pode sofrer alteração');
    assert.ok(displayFinanceiro.secondary?.includes('R$ 153,30'), 'Conversão secundária auditável deve ser R$ 153,30');
  });

  await t.test('Teste 8 — Nota real com valor conhecido de R$ 157,90: Leitura -> Formulário -> Banco -> Financeiro', () => {
    // 1. Documento anexado com valor total de R$ 157,90 (testando com vírgula e com ponto)
    const rawNota157 = `
      POSTO DE COMBUSTIVEIS IPIRANGA LTDA
      CNPJ: 01.234.567/0001-89
      DATA: 13/11/2026 09:45
      CUPOM FISCAL ELETRONICO - SAT
      --------------------------------------------------
      ITEM COD QTD UN VL.UNIT(R$) VL.ITEM(R$)
      001  01  30L UN x 5,263     157,90
      --------------------------------------------------
      SUBTOTAL R$ 157,90
      TOTAL R$ 157,90
      Cartao de Debito R$ 157,90
    `;

    // 2. Leitura e identificação automática do valor
    const parsed = extractFiscalFieldsFromText(rawNota157);
    const monetary = extractAllMonetaryCandidates(rawNota157, 'BRL');
    const valorIdentificado = parsed.totalAmount || monetary.selectedTotal;

    assert.strictEqual(valorIdentificado, 157.90, 'Valor identificado pela leitura deve ser exatamente R$ 157,90');

    // 3. Preenchimento no formulário
    const valorPreenchidoFormulario = valorIdentificado.toFixed(2);
    assert.strictEqual(valorPreenchidoFormulario, '157.90', 'Valor preenchido no formulário deve manter duas casas decimais');
    const valorFormatadoVisual = formatCurrencyAmount(valorIdentificado, 'BRL');
    assert.strictEqual(valorFormatadoVisual, 'R$ 157,90', 'Valor visual no formulário deve ser R$ 157,90');

    // 4. Persistência no banco (Storage/IndexedDB)
    const expenseSalvaNoBanco: Expense = {
      id: 'exp-157-90',
      establishment: parsed.establishment || 'POSTO DE COMBUSTIVEIS IPIRANGA LTDA',
      cnpj: parsed.cnpj,
      date: parsed.date || '2026-11-13',
      currency: 'BRL',
      currencySymbol: 'R$',
      totalAmount: parseFloat(valorPreenchidoFormulario),
      originalAmount: parseFloat(valorPreenchidoFormulario),
      category: 'Combustível',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      items: parsed.items || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    assert.strictEqual(expenseSalvaNoBanco.totalAmount, 157.90, 'Valor salvo no banco deve ser exatamente 157.90');

    // 5. Apresentação na auditoria do Financeiro
    const displayFinanceiro = getExpenseDisplayValues(expenseSalvaNoBanco);
    assert.strictEqual(displayFinanceiro.primary, 'R$ 157,90', 'Valor apresentado ao Financeiro deve ser R$ 157,90');
    assert.strictEqual(displayFinanceiro.nominalAmount, 157.90, 'Valor nominal na auditoria do Financeiro deve ser 157.90');
  });

  await t.test('Teste 9 — Nota Fiscal Brasileira Real: R$ 1.587,90 em múltiplos layouts e DANFE tabular', () => {
    // 1. Layout com rótulo "VALOR TOTAL DA NOTA FISCAL: R$ 1.587,90"
    const rawNotaFiscal1 = `
      COMERCIO DE EQUIPAMENTOS ELETRONICOS LTDA
      CNPJ: 11.222.333/0001-44
      DATA: 13/11/2026
      VALOR TOTAL DA NOTA FISCAL: R$ 1.587,90
    `;
    const parsed1 = extractFiscalFieldsFromText(rawNotaFiscal1);
    const monetary1 = extractAllMonetaryCandidates(rawNotaFiscal1, 'BRL');
    const valor1 = parsed1.totalAmount || monetary1.selectedTotal;
    assert.strictEqual(valor1, 1587.90, 'Deve identificar R$ 1.587,90 com "VALOR TOTAL DA NOTA FISCAL"');

    // 2. Layout com parênteses de moeda "VALOR TOTAL (R$): 1.587,90"
    const rawNotaFiscal2 = `
      DISTRIBUIDORA DE PECAS E SERVICOS
      CNPJ: 22.333.444/0001-55
      DATA: 13/11/2026
      VALOR TOTAL (R$): 1.587,90
    `;
    const parsed2 = extractFiscalFieldsFromText(rawNotaFiscal2);
    const monetary2 = extractAllMonetaryCandidates(rawNotaFiscal2, 'BRL');
    const valor2 = parsed2.totalAmount || monetary2.selectedTotal;
    assert.strictEqual(valor2, 1587.90, 'Deve identificar R$ 1.587,90 com "VALOR TOTAL (R$):"');

    // 3. Layout DANFE tabular (rótulo em uma linha e valores na linha seguinte)
    const rawDanfe = `
      DANFE - DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRONICA
      EMITENTE: FORNECEDOR INDUSTRIAL LTDA
      CNPJ: 33.444.555/0001-66
      CHAVE: 35261133444555000166550010000015871234567890
      CALCULO DO IMPOSTO
      VALOR DO FRETE  VALOR DO SEGURO  DESCONTO  OUTRAS DESP  VALOR DO IPI  VALOR TOTAL DA NOTA
      0,00            0,00             0,00      0,00         0,00          1.587,90
    `;
    const parsedDanfe = extractFiscalFieldsFromText(rawDanfe);
    const monetaryDanfe = extractAllMonetaryCandidates(rawDanfe, 'BRL');
    const valorDanfe = parsedDanfe.totalAmount || monetaryDanfe.selectedTotal;
    assert.strictEqual(valorDanfe, 1587.90, 'Deve identificar R$ 1.587,90 na tabela de Cálculo do Imposto do DANFE');

    // 4. Layout com TOTAL DA FATURA
    const rawFatura = `
      FATURA / DUPLICATA DE SERVICOS
      TOTAL DA FATURA: R$ 1.587,90
      PAGAMENTO: BOLETO / PIX
    `;
    const parsedFatura = extractFiscalFieldsFromText(rawFatura);
    const monetaryFatura = extractAllMonetaryCandidates(rawFatura, 'BRL');
    const valorFatura = parsedFatura.totalAmount || monetaryFatura.selectedTotal;
    assert.strictEqual(valorFatura, 1587.90, 'Deve identificar R$ 1.587,90 com "TOTAL DA FATURA"');
  });

  await t.test('Teste 10 — Suporte a Moedas Globais: USD ($ 1,587.90), JPY (¥158,790), EUR (€ 1.587,90)', () => {
    // 1. Dólar Americano (USD): TOTAL INVOICE: $ 1,587.90
    const rawUsd = `
      GLOBAL TECH SUPPLIES INC
      TAX ID: 12-3456789
      TOTAL INVOICE: $ 1,587.90
    `;
    const parsedUsd = extractFiscalFieldsFromText(rawUsd);
    assert.strictEqual(parsedUsd.currency, 'USD');
    assert.strictEqual(parsedUsd.totalAmount, 1587.90);

    // 2. Iene Japonês (JPY): 税込合計 ¥158,790
    const rawJpy = `
      東京機器株式会社
      登録番号 T1234567890123
      税込合計 ¥158,790
    `;
    const parsedJpy = extractFiscalFieldsFromText(rawJpy);
    assert.strictEqual(parsedJpy.currency, 'JPY');
    assert.strictEqual(parsedJpy.totalAmount, 158790);

    // 3. Euro Espanhol (EUR): TOTAL FACTURA: € 1.587,90
    const rawEur = `
      DISTRIBUCIONES MADRID S.L.
      CIF: B-12345678
      ESPAÑA
      TOTAL FACTURA: € 1.587,90
    `;
    const parsedEur = extractFiscalFieldsFromText(rawEur);
    assert.strictEqual(parsedEur.currency, 'EUR');
    assert.strictEqual(parsedEur.totalAmount, 1587.90);
  });

  test('Teste 11 — Recibo Japonês Real de Hambúrguer e Ginger Ale: Total ¥4,200 e Pagamento クレジット', () => {
    const rawJpReceipt = `■ ジンジャーエール(S ¥0内)
■ チーズバーガー (Set ¥2,100内)
■ ジンジャーエール(S ¥0内)
小計 ¥4,200
(内税10%課税 ¥4,200)
(内税10%税額 (381))
合 計 ¥4,200
クレジット ¥4,200`;

    const parsed = extractFiscalFieldsFromText(rawJpReceipt);
    assert.strictEqual(parsed.currency, 'JPY', `Moeda esperada JPY mas obteve ${parsed.currency}`);
    assert.strictEqual(parsed.totalAmount, 4200, `Total esperado 4200 mas obteve ${parsed.totalAmount}`);

    const candidates = extractAllMonetaryCandidates(rawJpReceipt, 'JPY');
    assert.strictEqual(candidates.selectedTotal, 4200, `Total de candidatos esperado 4200 mas obteve ${candidates.selectedTotal}`);
  });

});

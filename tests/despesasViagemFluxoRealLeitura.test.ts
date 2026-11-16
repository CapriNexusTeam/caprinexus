import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { performLocalReceiptExtraction } from '../src/components/despesasViagem/services/receiptScanner';

describe('Despesas de Viagem — Testes de Fluxo Real de Leitura e Preenchimento Automático', () => {
  it('1. Deve extrair valor total inteiro (ex: TOTAL R$ 50) e fornecedor com precisão', () => {
    const rawText = `
      ESTACIONAMENTO CENTRAL LTDA
      CNPJ: 12.345.678/0001-90
      DATA: 15/11/2026 14:30
      CUPOM FISCAL
      1 DIARIA DE VEICULO R$ 50
      SUBTOTAL: R$ 50
      TOTAL R$ 50
      DINHEIRO: R$ 100
      TROCO: R$ 50
    `;

    const parsed = extractFiscalFieldsFromText(rawText);
    assert.strictEqual(parsed.totalAmount, 50, 'Deve identificar valor total de 50');
    assert.strictEqual(parsed.establishment, 'ESTACIONAMENTO CENTRAL LTDA');
    assert.strictEqual(parsed.cnpj, '12.345.678/0001-90');
    assert.strictEqual(parsed.date, '2026-11-15');
  });

  it('2. Deve extrair PDF digital internacional sem CNPJ (ex: Hotel ou Uber) com total e data', () => {
    const rawText = `
      GRAND HYATT TOKYO
      Invoice Number: 984521
      Guest: Pedro Silverio
      Check-in: 2026-10-10
      Check-out: 2026-10-12
      Room Charge: $ 450.00
      Taxes and Fees: $ 45.00
      TOTAL AMOUNT: $ 495.00
      PAID BY VISA **** 1234
    `;

    const parsed = extractFiscalFieldsFromText(rawText);
    assert.strictEqual(parsed.totalAmount, 495, 'Deve extrair valor total de $ 495.00');
    assert.strictEqual(parsed.currency, 'USD', 'Deve detectar moeda USD');
    assert.strictEqual(parsed.establishment, 'GRAND HYATT TOKYO');
    assert.strictEqual(parsed.date, '2026-10-10');
    assert.strictEqual(parsed.receiptNumber, '984521');
  });

  it('3. Deve mapear dados extraídos diretamente para os campos de despesa em performLocalReceiptExtraction', async () => {
    const rawPdfText = `
      POSTO IPIRANGA RODOVIA SP 280
      AUTO POSTO CASTELO BRANCO LTDA
      CNPJ: 45.678.901/0001-23
      IE: 123.456.789.000
      DATA: 12/11/2026 09:15:00
      NFC-e Nº 000458792 Serie 1
      -----------------------------------------------
      GASOLINA ADITIVADA 45,50 L x R$ 5,89 = R$ 267,99
      -----------------------------------------------
      QTD TOTAL DE ITENS: 1
      VALOR TOTAL R$ 267,99
      FORMA DE PAGAMENTO: CARTAO DE CREDITO
      VALOR PAGO R$ 267,99
      TRIBUTOS APROXIMADOS (LEI 12.741/2012): R$ 85,20
    `;

    const result = await performLocalReceiptExtraction({
      imageBase64: 'data:application/pdf;base64,JVBERi0xLjQK',
      mimeType: 'application/pdf',
      fileName: 'comprovante_combustivel.pdf',
      fileSizeBytes: 24500,
      pdfExtractedText: rawPdfText,
      existingExpenses: [],
      sessionLogs: []
    });

    assert.strictEqual(result.totalAmount, 267.99, 'Valor total deve ser 267.99');
    assert.strictEqual(result.establishment, 'POSTO IPIRANGA RODOVIA SP 280');
    assert.strictEqual(result.cnpj, '45.678.901/0001-23');
    assert.strictEqual(result.date, '2026-11-12');
    assert.strictEqual(result.receiptNumber, '000458792');
    assert.strictEqual(result.category, 'Combustível', 'Deve categorizar automaticamente como Combustível');
  });

  it('4. Deve diferenciar rigorosamente Total de Tributos, Subtotal, Itens e Troco em Cupom Fiscal', () => {
    const rawText = `
      RESTAURANTE E CHURRASCARIA BOM GOSTO LTDA
      CNPJ: 01.234.567/0001-89
      DATA 08/11/2026
      ITEM 1 REFEICAO BUFFET R$ 89,90
      ITEM 2 SUCO NATURAL R$ 12,00
      SUBTOTAL R$ 101,90
      DESCONTO CONVENIO R$ 10,00
      TOTAL A PAGAR R$ 91,90
      TRIBUTOS (LEI 12.741/12) R$ 18,38
      DINHEIRO R$ 100,00
      TROCO R$ 8,10
    `;

    const parsed = extractFiscalFieldsFromText(rawText);
    assert.strictEqual(parsed.totalAmount, 91.90, 'Total a pagar deve ser estritamente 91.90');
    assert.notStrictEqual(parsed.totalAmount, 101.90, 'Não deve confundir com subtotal');
    assert.notStrictEqual(parsed.totalAmount, 18.38, 'Não deve confundir com tributos');
    assert.notStrictEqual(parsed.totalAmount, 8.10, 'Não deve confundir com troco');
  });

  it('5. Deve extrair valor decimal pequeno (< 1.00) como pedágio fracionado ou café', () => {
    const rawText = `
      CONCESSIONARIA RODOVIARIA PAULISTA
      CNPJ: 09.876.543/0001-21
      DATA: 10/11/2026
      TARIFA DIFERENCIADA
      VALOR TOTAL R$ 0,75
    `;

    const parsed = extractFiscalFieldsFromText(rawText);
    assert.strictEqual(parsed.totalAmount, 0.75, 'Deve identificar valor total de 0.75');
  });

  it('6. Deve suportar leitura em Yen Japonês (JPY) com números inteiros e sem decimais', () => {
    const rawText = `
      セブン-イレブン 渋谷店
      2026年11月05日 19:22
      お買上明細
      おにぎり ¥ 180
      緑茶 ¥ 160
      小計 ¥ 340
      外税 (10%対象) ¥ 34
      合 計 ¥ 374
      現 計 ¥ 1,000
      お 釣 ¥ 626
    `;

    const parsed = extractFiscalFieldsFromText(rawText);
    assert.strictEqual(parsed.totalAmount, 374, 'Deve extrair 374 ienes como valor total');
    assert.strictEqual(parsed.currency, 'JPY', 'Moeda deve ser JPY');
  });
});

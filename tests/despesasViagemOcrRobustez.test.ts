import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { scoreFiscalExtraction } from '../src/components/despesasViagem/services/ocrEngine';
import { validateExtractedReceipt, inferExpenseCategory } from '../src/components/despesasViagem/services/receiptScanner';

describe('Módulo Despesas de Viagem — Robustez e Resiliência na Leitura de Comprovantes', () => {

  it('1. Deve extrair dados da nota fiscal real com ruído de dobra sobre o Valor TOTAL e rótulo "Cnpi:"', () => {
    const rawOcrNoiseText = `
QUINTA DO MARQUES
QUINTA DO MARQUES RESTAURANTE E LANCHE LTD
Cnpi: 11.384.785/0001-60  I.E.: 653133223118
End.: Rua Fernando Pessoa, 345 loja 3
Bairro: Mombaça - San Roque - 18.132-803

DANFE NFC-e
Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica

COD | DESC | QTD | UN | VL UN | VL ITEM
2073 AGUA MINERAL 500 ML 1,000 UN % 9,90 = 9,90
71 SELF SERVICE Q MARQUES K 0,670 KB x 137,90 = 92,39
2074 SUCOS NATURAIS DIVERSOS — 1,000 UM x 18,50 = 18,50
71 SELF SERVICE Q MARQUES K — 0,490 K6 x 137,90 < 67,57
1007 HALLS 28G 2,000 UM x 3,50 = 7,00

Subtotal: R$ 195,36
Valor TOTAL: R$ DS   <-- Ruído de dobra no papel
Cartao de Credito R$ 195,36

Observacoes do Contribuinte
Valor aproximado dos Tributos deste Cupom R$ 62,43 (Conforme Lei Fed. 12.741/2012)

CONSUMIDOR NÃO IDENTIFICADO
No .: 000108762 Serie; 007
Emissao: 17/09/2026 12:06:10
`;

    const parsed = extractFiscalFieldsFromText(rawOcrNoiseText);

    // CNPJ recuperado mesmo com 'Cnpi:'
    assert.strictEqual(parsed.cnpj, '11.384.785/0001-60');
    assert.strictEqual(parsed.taxId, '11.384.785/0001-60');

    // Razão Social
    assert.strictEqual(parsed.establishment, 'QUINTA DO MARQUES RESTAURANTE E LANCHE LTD');

    // Valor Total recuperado via fallback do comprovante de cartão / subtotal
    assert.strictEqual(parsed.totalAmount, 195.36);

    // Tributos
    assert.strictEqual(parsed.taxesAmount, 62.43);

    // Data e Hora
    assert.strictEqual(parsed.date, '2026-09-17');
    assert.strictEqual(parsed.time, '12:06');

    // Número e Série
    assert.strictEqual(parsed.receiptNumber, '000108762');
    assert.strictEqual(parsed.series, '007');

    // Forma de Pagamento
    assert.strictEqual(parsed.paymentMethod, 'Cartão Pessoal');

    // Itens discriminados
    assert.ok(parsed.items && parsed.items.length >= 4, 'Deve extrair itens mesmo com variações de pontuação OCR');

    // Pontuação de relevância fiscal
    const score = scoreFiscalExtraction(parsed, rawOcrNoiseText);
    assert.ok(score >= 80, `Pontuação fiscal deve ser alta (obtido: ${score})`);
  });

  it('2. Deve recuperar Valor Total a partir da soma dos itens quando o rodapé do documento estiver cortado', () => {
    const semTotalText = `
POSTO IPIRANGA EXPRESS LTDA
CNPJ: 02.456.789/0001-11
Data: 2026-10-15 14:30:00

01 Cafe expresso 1 x 8,50 = 8,50
02 Pao de queijo 2 x 7,00 = 14,00
03 Agua sem gas 1 x 6,00 = 6,00
`;

    const parsed = extractFiscalFieldsFromText(semTotalText);
    assert.strictEqual(parsed.establishment, 'POSTO IPIRANGA EXPRESS LTDA');
    assert.strictEqual(parsed.cnpj, '02.456.789/0001-11');
    assert.strictEqual(parsed.items?.length, 3);
    assert.strictEqual(parsed.totalAmount, 28.50, 'Deve somar 8.50 + 14.00 + 6.00 = 28.50');
  });

  it('3. Deve classificar a categoria como Alimentação para restaurante / lanches', () => {
    const category = inferExpenseCategory('QUINTA DO MARQUES RESTAURANTE E LANCHE LTD');
    assert.strictEqual(category, 'Alimentação');
  });

  it('4. Validação completa deve marcar o documento como VALIDADO sem campos faltantes', () => {
    const rawText = `
QUINTA DO MARQUES RESTAURANTE E LANCHE LTD
CNPJ: 11.384.785/0001-60
Valor TOTAL: R$ 195,36
Data: 17/09/2026 12:06
No.: 000108762
`;
    const fields = extractFiscalFieldsFromText(rawText);
    const summary = validateExtractedReceipt({
      establishment: fields.establishment || '',
      cnpj: fields.cnpj || '',
      totalAmount: fields.totalAmount || 0,
      currency: fields.currency || 'BRL',
      currencySymbol: fields.currencySymbol || 'R$',
      issuingCountry: fields.issuingCountry || 'Brasil',
      date: fields.date || '',
      time: fields.time || '',
      receiptNumber: fields.receiptNumber || '',
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      items: [],
      extractedText: rawText,
      confidence: { overall: 0.95 }
    }, {
      fileName: 'quinta_do_marques.jpg',
      mimeType: 'image/jpeg',
      existingExpenses: []
    });

    assert.strictEqual(summary.overallStatus, 'VALIDADO');
    assert.strictEqual(summary.duplicateCheck.isDuplicate, false);
    assert.ok(summary.overallStatusLabel.length > 0);
  });

  it('5. Deve extrair fatura chinesa com 统一社会信用代码 e ¥ 850.00 sem quebras', () => {
    const fapiaoText = `
北京科技有限公司
统一社会信用代码: 91110108MA01ABCD12
发票号码: 23112000000123456789
开票日期: 2026年11月04日
价税合计 (小写): ¥ 850.00
`;
    const parsed = extractFiscalFieldsFromText(fapiaoText);
    assert.strictEqual(parsed.currency, 'CNY');
    assert.strictEqual(parsed.taxId, '91110108MA01ABCD12');
    assert.strictEqual(parsed.totalAmount, 850.00);
    assert.strictEqual(parsed.date, '2026-11-04');
  });
});

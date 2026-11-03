import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { validateExtractedReceipt, inferExpenseCategory } from '../src/components/despesasViagem/services/receiptScanner';

export const SAMPLE_PT_TEXT = `
NOTA DE DESPESA — MODELO FICTÍCIO
Teste de leitura em português • Moeda: Real brasileiro (BRL)
DOCUMENTO FICTÍCIO — SOMENTE PARA TESTE DE LEITURA / NÃO É DOCUMENTO FISCAL
Fornecedor Café Exemplo Comércio Ltda.
CNPJ fictício 12.345.678/0001-90 (fictício)
Número BR-2026-00481
Data de emissão 03/11/2026
Cliente Empresa Teste Ltda.
Item Descrição Qtd. Valor unitário Total
01 Refeição executiva 2 R$ 48,50 R$ 97,00
02 Água mineral 500 ml 3 R$ 4,00 R$ 12,00
03 Café expresso 2 R$ 7,50 R$ 15,00
Subtotal R$ 124,00
Desconto R$ 0,00
VALOR TOTAL R$ 124,00
Pagamento: Cartão de crédito • Local: Ourinhos/SP • Identificador: TESTE-BR-00481
`;

export const SAMPLE_EN_TEXT = `
EXPENSE INVOICE — FICTIONAL SAMPLE
English OCR test • Currency: US Dollar (USD)
DOCUMENTO FICTÍCIO — SOMENTE PARA TESTE DE LEITURA / NÃO É DOCUMENTO FISCAL
Vendor Northstar Office Supplies LLC
Tax ID 00-1234567 (fictional)
Invoice number US-INV-2026-0197
Issue date November 3, 2026
Bill to Example Travel Services Inc.
No. Description Qty. Unit price Line total
01 Portable phone charger 1 $ 24.99 $ 24.99
02 USB-C cable 2 $ 8.50 $ 17.00
03 Notebook 3 $ 3.00 $ 9.00
Subtotal $ 50.99
Sales tax (8%) $ 4.08
TOTAL DUE $ 55.07
Payment method: Credit card • Location: Springfield, USA • Reference: SAMPLE-US-0197
`;

export const SAMPLE_JA_TEXT = `
領収書・請求明細（架空のテスト用）
日本語OCRテスト書類 | 通貨：日本円（JPY / 円）
サンプル書類 — OCRテスト専用 / 実際の税務書類ではありません

発行者（販売者） サンプル商事株式会社
登録番号（架空） T0000000000000 (架空)
伝票番号 JP-2026-00852
発行日 2026年11月3日
宛名 テスト旅行サービス株式会社
所在地 東京都（架空）

番号 品目・内容 数量 単価 金額
01 昼食セット 2 ¥ 1,200 ¥ 2,400
02 ミネラルウォーター 3 ¥ 150 ¥ 450
03 コーヒー 2 ¥ 350 ¥ 700

小計 ¥ 3,550
消費税 (10%) ¥ 355
合計金額 ¥ 3,905

支払方法：クレジットカード
参照番号：SAMPLE-JP-00852
※ この書類は架空のサンプルであり、実際の請求書・領収書ではありません。
`;

describe('Bateria de Testes OCR Multilíngue (PT, EN, JA)', () => {
  it('1. Deve extrair dados da Nota em Português (BRL)', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_PT_TEXT);
    console.log('PARSED PT:', JSON.stringify(parsed, null, 2));
    assert.strictEqual(parsed.currency, 'BRL');
    assert.strictEqual(parsed.detectedLanguage, 'pt');
    assert.strictEqual(parsed.totalAmount, 124.0);
    assert.strictEqual(parsed.cnpj, '12.345.678/0001-90');
    assert.strictEqual(parsed.receiptNumber, 'BR-2026-00481');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'Café Exemplo Comércio Ltda.');
    assert.strictEqual(parsed.items?.length, 3);
  });

  it('2. Deve extrair dados do Invoice em Inglês (USD)', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_EN_TEXT);
    console.log('PARSED EN:', JSON.stringify(parsed, null, 2));
    assert.strictEqual(parsed.currency, 'USD');
    assert.strictEqual(parsed.detectedLanguage, 'en');
    assert.strictEqual(parsed.totalAmount, 55.07);
    assert.strictEqual(parsed.taxId, '00-1234567');
    assert.strictEqual(parsed.receiptNumber, 'US-INV-2026-0197');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'Northstar Office Supplies LLC');
    assert.strictEqual(parsed.items?.length, 3);
  });

  it('3. Deve extrair dados da Nota em Japonês (JPY)', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_JA_TEXT);
    console.log('PARSED JA:', JSON.stringify(parsed, null, 2));
    assert.strictEqual(parsed.currency, 'JPY');
    assert.strictEqual(parsed.detectedLanguage, 'ja');
    assert.strictEqual(parsed.totalAmount, 3905);
    assert.strictEqual(parsed.taxId, 'T0000000000000');
    assert.strictEqual(parsed.receiptNumber, 'JP-2026-00852');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'サンプル商事株式会社');
    assert.strictEqual(parsed.items?.length, 3);
  });

  it('4. Deve rodar validação estruturada completa para os 3 documentos sem inventar dados', () => {
    // 1. PT Validation
    const parsedPt = extractFiscalFieldsFromText(SAMPLE_PT_TEXT);
    const summaryPt = validateExtractedReceipt({
      establishment: parsedPt.establishment || '',
      cnpj: parsedPt.cnpj,
      taxId: parsedPt.taxId,
      receiptNumber: parsedPt.receiptNumber,
      date: parsedPt.date || '',
      totalAmount: parsedPt.totalAmount || 0,
      currency: parsedPt.currency,
      category: 'Alimentação',
      isFiscalDocument: true,
      items: parsedPt.items || [],
      confidence: { overall: 0.98 },
      detectedLanguage: parsedPt.detectedLanguage
    }, {
      fileName: 'nota_portugues_brl.pdf',
      mimeType: 'application/pdf'
    });

    assert.strictEqual(summaryPt.documentReceived.format, 'PDF (Documento Digital)');
    assert.strictEqual(summaryPt.amountDivergence.hasDivergence, false);
    assert.strictEqual(summaryPt.overallStatus, 'VALIDADO');
    assert.strictEqual(summaryPt.duplicateCheck.isDuplicate, false);

    // 2. EN Validation
    const parsedEn = extractFiscalFieldsFromText(SAMPLE_EN_TEXT);
    const summaryEn = validateExtractedReceipt({
      establishment: parsedEn.establishment || '',
      taxId: parsedEn.taxId,
      cnpj: parsedEn.cnpj,
      receiptNumber: parsedEn.receiptNumber,
      date: parsedEn.date || '',
      totalAmount: parsedEn.totalAmount || 0,
      currency: parsedEn.currency,
      category: 'Outros',
      isFiscalDocument: true,
      items: parsedEn.items || [],
      confidence: { overall: 0.98 },
      detectedLanguage: parsedEn.detectedLanguage,
      additionalInfo: parsedEn.additionalInfo
    }, {
      fileName: 'invoice_english_usd.pdf',
      mimeType: 'application/pdf'
    });

    assert.strictEqual(summaryEn.documentReceived.format, 'PDF (Documento Digital)');
    assert.strictEqual(summaryEn.amountDivergence.itemsSum, 50.99);
    assert.strictEqual(summaryEn.amountDivergence.declaredTotal, 55.07);
    // There is a tax difference of 4.08 requiring review before saving
    assert.strictEqual(summaryEn.amountDivergence.hasDivergence, true);
    assert.strictEqual(summaryEn.overallStatus, 'REVISAO_NECESSARIA');

    // 3. JA Validation
    const parsedJa = extractFiscalFieldsFromText(SAMPLE_JA_TEXT);
    const summaryJa = validateExtractedReceipt({
      establishment: parsedJa.establishment || '',
      taxId: parsedJa.taxId,
      cnpj: parsedJa.cnpj,
      receiptNumber: parsedJa.receiptNumber,
      date: parsedJa.date || '',
      totalAmount: parsedJa.totalAmount || 0,
      currency: parsedJa.currency,
      category: 'Alimentação',
      isFiscalDocument: true,
      items: parsedJa.items || [],
      confidence: { overall: 0.98 },
      detectedLanguage: parsedJa.detectedLanguage,
      additionalInfo: parsedJa.additionalInfo
    }, {
      fileName: 'receipt_japanese_jpy.pdf',
      mimeType: 'application/pdf'
    });

    assert.strictEqual(summaryJa.documentReceived.format, 'PDF (Documento Digital)');
    assert.strictEqual(summaryJa.amountDivergence.itemsSum, 3550);
    assert.strictEqual(summaryJa.amountDivergence.declaredTotal, 3905);
    // Subtotal vs Total with consumption tax of 355
    assert.strictEqual(summaryJa.amountDivergence.hasDivergence, true);
    assert.strictEqual(summaryJa.overallStatus, 'REVISAO_NECESSARIA');
  });

  it('5. Teste de segurança e integridade: conferência manual e não salvamento automático', () => {
    // Verificamos que a extração não gera ID de persistência ou grava no Storage sem confirmação
    const parsed = extractFiscalFieldsFromText(SAMPLE_PT_TEXT);
    assert.strictEqual((parsed as any).id, undefined);
    assert.strictEqual((parsed as any).savedAt, undefined);
  });
});

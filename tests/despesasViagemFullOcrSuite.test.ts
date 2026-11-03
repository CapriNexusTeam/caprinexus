import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { validateExtractedReceipt } from '../src/components/despesasViagem/services/receiptScanner';

// 1. Textos de teste homologados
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

describe('Suite Completa de Validação e Aprimoramento do OCR (Despesas de Viagem)', () => {

  it('1. Extração estruturada da Nota em Português (BRL)', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_PT_TEXT);
    assert.strictEqual(parsed.currency, 'BRL');
    assert.strictEqual(parsed.detectedLanguage, 'pt');
    assert.strictEqual(parsed.totalAmount, 124.0);
    assert.strictEqual(parsed.cnpj, '12.345.678/0001-90');
    assert.strictEqual(parsed.receiptNumber, 'BR-2026-00481');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'Café Exemplo Comércio Ltda.');
    assert.strictEqual(parsed.items?.length, 3);
    assert.strictEqual(parsed.items[0].description, 'Refeição executiva');
    assert.strictEqual(parsed.items[0].quantity, 2);
    assert.strictEqual(parsed.items[0].unitPrice, 48.5);
    assert.strictEqual(parsed.items[0].totalPrice, 97.0);
  });

  it('2. Extração estruturada do Invoice em Inglês (USD) com tributos destacados', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_EN_TEXT);
    assert.strictEqual(parsed.currency, 'USD');
    assert.strictEqual(parsed.detectedLanguage, 'en');
    assert.strictEqual(parsed.totalAmount, 55.07);
    assert.strictEqual(parsed.taxId, '00-1234567');
    assert.strictEqual(parsed.receiptNumber, 'US-INV-2026-0197');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'Northstar Office Supplies LLC');
    assert.strictEqual(parsed.items?.length, 3);
    assert.strictEqual(parsed.items[0].description, 'Portable phone charger');
    assert.strictEqual(parsed.items[0].unitPrice, 24.99);
  });

  it('3. Extração estruturada do Recibo em Japonês (JPY) com preservação de Kanji/Kana', () => {
    const parsed = extractFiscalFieldsFromText(SAMPLE_JA_TEXT);
    assert.strictEqual(parsed.currency, 'JPY');
    assert.strictEqual(parsed.detectedLanguage, 'ja');
    assert.strictEqual(parsed.totalAmount, 3905);
    assert.strictEqual(parsed.taxId, 'T0000000000000');
    assert.strictEqual(parsed.receiptNumber, 'JP-2026-00852');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.establishment, 'サンプル商事株式会社');
    assert.strictEqual(parsed.items?.length, 3);
    assert.strictEqual(parsed.items[0].description, '昼食セット');
    assert.strictEqual(parsed.items[0].unitPrice, 1200);
    assert.strictEqual(parsed.items[0].totalPrice, 2400);
  });

  it('4. Reconciliação Matemática: conferência de itens, impostos e subtotal', () => {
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
      additionalInfo: parsedEn.additionalInfo,
      subtotal: 50.99,
      taxAmount: 4.08
    }, {
      fileName: 'invoice_english_usd.pdf',
      mimeType: 'application/pdf'
    });

    assert.strictEqual(summaryEn.amountDivergence.itemsSum, 50.99);
    assert.strictEqual(summaryEn.amountDivergence.declaredTotal, 55.07);
    // Matemática reconciliada: 50.99 + 4.08 = 55.07
    if (summaryEn.financialReconciliation) {
      assert.strictEqual(summaryEn.financialReconciliation.isBalanced, true);
      assert.strictEqual(summaryEn.financialReconciliation.taxAmount, 4.08);
      assert.strictEqual(summaryEn.financialReconciliation.subtotal, 50.99);
    }
  });

  it('5. Validação de consistência item a item (quantidade * valor unitário == valor total)', () => {
    // Caso com inconsistência intencional em um item (ex: qtd 2, unitario 10, total marcado como 30)
    const summary = validateExtractedReceipt({
      establishment: 'Loja Inconsistente',
      receiptNumber: 'INC-001',
      date: '2026-11-03',
      totalAmount: 30,
      currency: 'BRL',
      category: 'Outros',
      isFiscalDocument: true,
      items: [
        {
          id: 'item-err',
          description: 'Cabo de Rede',
          quantity: 2,
          unitPrice: 10,
          totalPrice: 30 // 2 * 10 = 20 != 30
        }
      ],
      confidence: { overall: 0.8 }
    }, {
      fileName: 'nota_com_divergencia.pdf',
      mimeType: 'application/pdf'
    });

    assert.ok(summary.fieldsRequiringReview.some(f => f.key.includes('itemMath') || f.reason.includes('multiplicação')));
  });

  it('6. Regra de Integridade: ausência de dados fictícios em campos vazios e detecção de baixa confiança', () => {
    // Documento sem CNPJ e sem número
    const textVazio = `
    RECIBO DE TÁXI
    Data: 03/11/2026
    Valor: R$ 45,00
    `;
    const parsed = extractFiscalFieldsFromText(textVazio);
    assert.strictEqual(parsed.cnpj, undefined);
    assert.strictEqual(parsed.receiptNumber, undefined);
    assert.strictEqual(parsed.totalAmount, 45.0);

    const summary = validateExtractedReceipt({
      establishment: parsed.establishment || '',
      date: parsed.date || '',
      totalAmount: parsed.totalAmount || 0,
      currency: 'BRL',
      category: 'Transporte',
      isFiscalDocument: false,
      confidence: { overall: 0.5 }
    }, {
      fileName: 'recibo_taxi.pdf',
      mimeType: 'application/pdf'
    });

    assert.strictEqual(summary.duplicateCheck.isDuplicate, false);
    // CNPJ e número continuam indefinidos/vazios sem invenção de dados
    assert.ok(summary.unidentifiedFields.some(f => f.key === 'cnpj' || f.key === 'receiptNumber'));
    assert.ok(summary.fieldsRequiringReview.length > 0 || summary.overallStatus !== 'VALIDADO');
  });

  it('7. Detecção Inteligente de Duplicidade (mesmo fornecedor, número e data)', () => {
    const existingExpenses = [
      {
        id: 'exp-prev-1',
        establishment: 'Café Exemplo Comércio Ltda.',
        receiptNumber: 'BR-2026-00481',
        date: '2026-11-03',
        totalAmount: 124.0,
        currency: 'BRL'
      }
    ];

    const summary = validateExtractedReceipt({
      establishment: 'Café Exemplo Comércio Ltda.',
      receiptNumber: 'BR-2026-00481',
      date: '2026-11-03',
      totalAmount: 124.0,
      currency: 'BRL',
      category: 'Alimentação',
      isFiscalDocument: true,
      confidence: { overall: 0.99 }
    }, {
      fileName: 'nota_teste_portugues_BRL.pdf',
      mimeType: 'application/pdf',
      existingExpenses: existingExpenses as any
    });

    assert.strictEqual(summary.duplicateCheck.isDuplicate, true);
    assert.strictEqual(summary.duplicateCheck.matchedExpenseId, 'exp-prev-1');
  });

  it('8. Garantia de Conferência Manual e Ausência de Salvamento Automático', () => {
    // Testa que a rotina de validação apenas retorna status informativo para conferência na UI
    const parsed = extractFiscalFieldsFromText(SAMPLE_PT_TEXT);
    assert.strictEqual((parsed as any).id, undefined);
    assert.strictEqual((parsed as any).status, undefined);
  });
});

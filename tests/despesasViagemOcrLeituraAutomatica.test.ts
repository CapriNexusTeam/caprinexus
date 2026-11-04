import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { validateExtractedReceipt, inferExpenseCategory } from '../src/components/despesasViagem/services/receiptScanner';
import { ExtractedReceiptData } from '../src/components/despesasViagem/types/rdv';

describe('Módulo Despesas de Viagem — Motor de Leitura Automática e Extração de Comprovantes', () => {

  // Texto real correspondente à foto da nota fiscal enviada pelo usuário (Quinta do Marques)
  const textoRealNotaQuintaDoMarques = `
QUINTA DO MARQUES
QUINTA DO MARQUES RESTAURANTE E LANCHE LTD
Cnpj: 11.384.785/0001-60  I.E.: 653133223118
End.: Rua Fernando Pessoa, 345 loja 3
Bairro: Mombaça - Sao Roque - 18.132-803

DANFE NFC-e
Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica

COD|DESC|QTD|UN|VL UN|DESC|VL ITEM
2073 AGUA MINERAL 500 ML 1,000 UN x 9,90 = 9,90
71 SELF SERVICE Q MARQUES K 0,670 KG x 137,90 = 92,39
2074 SUCOS NATURAIS DIVERSOS 1,000 UN x 18,50 = 18,50
71 SELF SERVICE Q MARQUES K 0,490 KG x 137,90 = 67,57
1007 HALLS 28G 2,000 UN x 3,50 = 7,00

Subtotal: R$ 195,36
Valor TOTAL: R$ 195,36
Cartao de Credito R$ 195,36

Observacoes do Contribuinte
Valor aproximado dos Tributos deste Cupom R$ 62,43 (Conforme Lei Fed. 12.741/2012)

CONSUMIDOR NAO IDENTIFICADO

No.: 000108762 Serie: 007
Emissao: 17/09/2026 12:06:10
`;

  it('1. Deve extrair todos os campos essenciais do comprovante real enviado (Quinta do Marques)', () => {
    const fields = extractFiscalFieldsFromText(textoRealNotaQuintaDoMarques);

    // CNPJ e Estabelecimento
    assert.strictEqual(fields.cnpj, '11.384.785/0001-60');
    assert.strictEqual(fields.taxId, '11.384.785/0001-60');
    assert.strictEqual(fields.establishment, 'QUINTA DO MARQUES RESTAURANTE E LANCHE LTD');

    // Valor Total e Impostos
    assert.strictEqual(fields.totalAmount, 195.36);
    assert.strictEqual(fields.taxesAmount, 62.43);

    // Data e Hora
    assert.strictEqual(fields.date, '2026-09-17');
    assert.strictEqual(fields.time, '12:06');

    // Número do Documento e Série
    assert.strictEqual(fields.receiptNumber, '000108762');
    assert.strictEqual(fields.series, '007');

    // Forma de Pagamento
    assert.strictEqual(fields.paymentMethod, 'Cartão Pessoal');

    // Categoria Inferida
    const category = inferExpenseCategory(fields.establishment + ' ' + textoRealNotaQuintaDoMarques);
    assert.strictEqual(category, 'Alimentação');

    // Itens discriminados
    assert.ok(fields.items && fields.items.length >= 4, `Esperado ao menos 4 itens, obtido: ${fields.items?.length}`);
    const agua = fields.items?.find(i => i.description.includes('AGUA MINERAL'));
    assert.ok(agua, 'Item Água Mineral deve ser extraído');
    assert.strictEqual(agua?.quantity, 1);
    assert.strictEqual(agua?.totalPrice, 9.9);

    const selfService = fields.items?.find(i => i.description.includes('SELF SERVICE'));
    assert.ok(selfService, 'Item Self Service deve ser extraído');
  });

  it('2. Validação obrigatória: Documento legível com dados fiscais deve receber status VALIDADO', () => {
    const parsed = extractFiscalFieldsFromText(textoRealNotaQuintaDoMarques);
    const mockData: Omit<ExtractedReceiptData, 'validationSummary'> = {
      establishment: parsed.establishment || '',
      cnpj: parsed.cnpj,
      taxId: parsed.taxId,
      receiptNumber: parsed.receiptNumber,
      date: parsed.date || '',
      time: parsed.time || '',
      totalAmount: parsed.totalAmount || 0,
      currency: 'BRL',
      originalAmount: parsed.totalAmount || 0,
      detectedLanguage: 'pt',
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      items: parsed.items || [],
      extractedText: textoRealNotaQuintaDoMarques,
      confidence: {
        overall: 0.95,
        establishment: 0.95,
        cnpj: 0.98,
        amount: 0.99,
        date: 0.97
      }
    };

    const summary = validateExtractedReceipt(mockData, {
      fileName: 'media_1793820410520_12b8a22f.jpg',
      mimeType: 'image/jpeg'
    });

    assert.strictEqual(summary.overallStatus, 'VALIDADO');
    assert.ok(summary.overallStatusLabel.includes('Leitura concluída') || summary.overallStatusLabel.includes('validado'));
    assert.strictEqual(summary.duplicateCheck.isDuplicate, false);
  });

  it('3. Prevenção de falso sucesso: Documento ilegível ou vazio deve receber status FALHA', () => {
    const mockVazio: Omit<ExtractedReceiptData, 'validationSummary'> = {
      establishment: '',
      cnpj: '',
      receiptNumber: '',
      date: '',
      totalAmount: 0,
      currency: 'BRL',
      originalAmount: 0,
      detectedLanguage: 'pt',
      category: 'Outros',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: false,
      items: [],
      extractedText: 'texto ilegivel borrado sem dados',
      confidence: { overall: 0.1 }
    };

    const summary = validateExtractedReceipt(mockVazio, {
      fileName: 'imagem_borrada.jpg',
      mimeType: 'image/jpeg'
    });

    // Não pode dar sucesso quando nada foi extraído!
    assert.strictEqual(summary.overallStatus, 'FALHA');
    assert.ok(summary.overallStatusLabel.includes('Falha na leitura'));
    assert.strictEqual(summary.identifiedFields.length, 0);
  });

  it('4. Detecção de divergência entre soma dos itens e valor total', () => {
    const mockDivergente: Omit<ExtractedReceiptData, 'validationSummary'> = {
      establishment: 'Restaurante Exemplo',
      cnpj: '12.345.678/0001-90',
      receiptNumber: '1234',
      date: '2026-10-15',
      totalAmount: 150.00,
      currency: 'BRL',
      originalAmount: 150.00,
      detectedLanguage: 'pt',
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      items: [
        { id: '1', description: 'Prato Executivo', quantity: 1, unitPrice: 50.00, totalPrice: 50.00 },
        { id: '2', description: 'Bebida', quantity: 1, unitPrice: 10.00, totalPrice: 10.00 }
      ], // Soma dos itens = 60 != 150 declarado
      confidence: { overall: 0.9 }
    };

    const summary = validateExtractedReceipt(mockDivergente);
    assert.strictEqual(summary.amountDivergence.hasDivergence, true);
    assert.strictEqual(summary.overallStatus, 'REVISAO_NECESSARIA');
  });

  it('5. Validação de formato de CNPJ incompleto ou inválido', () => {
    const mockCnpjRuim: Omit<ExtractedReceiptData, 'validationSummary'> = {
      establishment: 'Posto Rodovia',
      cnpj: '123456', // Apenas 6 dígitos
      date: '2026-10-10',
      totalAmount: 200.00,
      currency: 'BRL',
      originalAmount: 200.00,
      detectedLanguage: 'pt',
      category: 'Combustível',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      items: [],
      confidence: { overall: 0.8 }
    };

    const summary = validateExtractedReceipt(mockCnpjRuim);
    const cnpjIssue = summary.fieldsRequiringReview.find(f => f.key === 'cnpj');
    assert.ok(cnpjIssue, 'Divergência de dígitos do CNPJ deve ser identificada');
  });
});


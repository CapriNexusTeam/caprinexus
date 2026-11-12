// tests/despesasViagemScannerMelhorias.test.ts
// Testes de extração fiscal (NF-e, NFC-e, NFS-e, multi-itens, validação e layout do Scanner)

import './setupMockStorage';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  extractFiscalFieldsFromText,
  isValidCnpj,
  isValidFiscalKey,
  isValidCalendarDate,
  isValidEstablishmentName
} from '../src/components/despesasViagem/services/pdfService';
import {
  extractAllMonetaryCandidates,
  recordMonetaryTechnicalAudit
} from '../src/components/despesasViagem/services/monetaryExtractor';
import {
  analyzeReceiptImage,
  inferExpenseCategory,
  buildStandardizedOcrPayload
} from '../src/components/despesasViagem/services/receiptScanner';

test('Scanner de Notas Fiscais — Extração Fiscal, Validação e Layout Responsivo', async (t) => {
  await t.test('1. NF-e / DANFE multi-linha: extrai Razão Social, CNPJ, Número, Série, Chave 44 dígitos, Tributos e Itens', () => {
    const danfeText = `
DANFE - DOCUMENTO AUXILIAR DA NOTA FISCAL ELETRÔNICA
Razão Social: AUTO POSTO ESTRADA REAL LTDA
CNPJ: 11.222.333/0001-81
NF-e Nº 000458912
Série: 002
Data de Emissão: 10/11/2026 14:32
Chave de Acesso: 3526 1111 2223 3300 0181 5500 2000 4589 1210 0000 0019
001 GASOLINA COMUM ADITIVADA 27101259 060 5656 LT 40,00 6,15 246,00
002 ADITIVO PARA MOTOR FLEX 38119090 060 5405 UN 1,00 34,00 34,00
Valor Aproximado dos Tributos: R$ 48,50
Valor Total da Nota: R$ 280,00
Forma de Pagamento: Cartão Corporativo
    `;

    const parsed = extractFiscalFieldsFromText(danfeText);
    assert.equal(parsed.establishment, 'AUTO POSTO ESTRADA REAL LTDA');
    assert.equal(parsed.cnpj, '11.222.333/0001-81');
    assert.equal(parsed.receiptNumber, '000458912');
    assert.equal(parsed.series, '002');
    assert.equal(parsed.date, '2026-11-10');
    assert.equal(parsed.time, '14:32');
    assert.equal(parsed.totalAmount, 280);
    assert.equal(parsed.taxesAmount, 48.5);
    assert.equal(parsed.paymentMethod, 'Cartão Corporativo');
    assert.equal(parsed.fiscalKey, '35261111222333000181550020004589121000000019');
    assert.ok(parsed.items && parsed.items.length === 2, `Esperado 2 itens DANFE, obtido ${parsed.items?.length}`);
    assert.equal(parsed.items![0].quantity, 40);
    assert.equal(parsed.items![0].unitPrice, 6.15);
    assert.equal(parsed.items![0].totalPrice, 246);
    assert.equal(inferExpenseCategory(`${parsed.establishment} ${danfeText}`), 'Combustível');
  });

  await t.test('2. NFC-e em 2 linhas por item: extrai múltiplos itens, PIX e total', () => {
    const nfceText = `
CHURRASCARIA BOI NA BRASA LTDA
CNPJ: 11.222.333/0001-81
Extrato Nº 098123
Série: 001
11/11/2026 12:45
001 7891000100103 ALMOÇO EXECUTIVO BUFFET
1,000 UN x 68,90 = 68,90
002 7891000200202 SUCO NATURAL LARANJA 400ML
2,000 UN x 11,50 = 23,00
Valor Total: R$ 91,90
PIX
    `;

    const parsed = extractFiscalFieldsFromText(nfceText);
    assert.equal(parsed.establishment, 'CHURRASCARIA BOI NA BRASA LTDA');
    assert.equal(parsed.receiptNumber, '098123');
    assert.equal(parsed.series, '001');
    assert.equal(parsed.date, '2026-11-11');
    assert.equal(parsed.totalAmount, 91.9);
    assert.equal(parsed.paymentMethod, 'PIX');
    assert.ok(parsed.items && parsed.items.length === 2, 'Deve extrair os 2 itens em 2 linhas da NFC-e');
    assert.equal(parsed.items![1].quantity, 2);
    assert.equal(parsed.items![1].totalPrice, 23);
    assert.equal(inferExpenseCategory(`${parsed.establishment} ${nfceText}`), 'Alimentação');
  });

  await t.test('3. NFS-e: extrai prestador, serviço discriminado, data, série e total', () => {
    const nfseText = `
NOTA FISCAL DE SERVIÇOS ELETRÔNICA - NFS-e
Prestador de Serviços: HOTEL IMPERIAL PALACE LTDA
CNPJ: 11.222.333/0001-81
Número da Nota: 2026000412
Série: RPS
Data de Emissão: 09/11/2026
Discriminação dos Serviços: Hospedagem executiva 2 diárias com café da manhã
Valor Total da Nota: R$ 540,00
    `;

    const parsed = extractFiscalFieldsFromText(nfseText);
    assert.equal(parsed.establishment, 'HOTEL IMPERIAL PALACE LTDA');
    assert.equal(parsed.receiptNumber, '2026000412');
    assert.equal(parsed.series, 'RPS');
    assert.equal(parsed.date, '2026-11-09');
    assert.equal(parsed.totalAmount, 540);
    assert.ok(parsed.items && parsed.items.length === 1, 'NFS-e deve preencher item pela discriminação dos serviços');
    assert.ok(parsed.items![0].description.includes('Hospedagem executiva'));
    assert.equal(inferExpenseCategory(`${parsed.establishment} ${nfseText}`), 'Hospedagem');
  });

  await t.test('4. Classificação automática de categorias e datas/CNPJ/chave inválidos', () => {
    assert.equal(inferExpenseCategory('CONCESSIONARIA ECOVIAS TARIFA PEDAGIO'), 'Pedágio');
    assert.equal(inferExpenseCategory('UBER TRIP CORRIDA AEROPORTO'), 'Transporte');
    assert.equal(inferExpenseCategory('ESTAPAR ESTACIONAMENTO CENTRO'), 'Estacionamento');
    assert.equal(inferExpenseCategory('DROGARIA SAO PAULO FARMACIA'), 'Outros');

    assert.equal(isValidCalendarDate('2026-11-12'), true);
    assert.equal(isValidCalendarDate('2026-02-31'), false);
    assert.equal(isValidCnpj('11.222.333/0001-81'), true);
    assert.equal(isValidCnpj('11.222.333/0001-00'), false);
    assert.equal(isValidFiscalKey('35261111222333000181550020004589121000000019'), true);
    assert.equal(isValidFiscalKey('35261111222333000181550020004589121000000016'), false);
  });

  await t.test('5. Documento ilegível: não inventa data ou total e sinaliza conferência manual', async () => {
    const res = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,' + Buffer.from('<svg><text>[ILEGÍVEL]</text></svg>').toString('base64'),
      mimeType: 'image/jpeg',
      fileName: 'nota-borrada.jpg',
      pdfExtractedText: ''
    });

    assert.equal(res.date, '');
    assert.equal(res.totalAmount, 0);
    assert.equal(res.validationSummary?.overallStatus, 'FALHA');
    assert.ok((res.validationSummary?.unidentifiedFields.length || 0) >= 3);
  });

  await t.test('6. Layout e Responsividade do ReceiptScannerModal.tsx: sem overflow horizontal nem botões cortados', () => {
    const modalPath = path.resolve(
      process.cwd(),
      'src/components/despesasViagem/components/ReceiptScannerModal.tsx'
    );
    const modalSrc = fs.readFileSync(modalPath, 'utf8');

    assert.ok(modalSrc.includes('overflow-x-hidden'), 'Container do modal deve bloquear rolagem horizontal');
    assert.ok(modalSrc.includes('lg:col-span-5 min-w-0') && modalSrc.includes('lg:col-span-7 min-w-0'), 'Colunas do grid devem usar min-w-0');
    assert.ok(modalSrc.includes('Analisando documento fiscal...'), 'Deve exibir mensagem oficial de carregamento');
    assert.ok(modalSrc.includes('sm:flex-wrap'), 'Ações inferiores devem permitir quebra responsiva sem cortar botões');
    assert.ok(modalSrc.includes('Série') && modalSrc.includes('Impostos / Tributos'), 'Formulário deve expor Série e Impostos extraídos');
    assert.ok(modalSrc.includes('Subtotal') && modalSrc.includes('Endereço do Estabelecimento'), 'Formulário deve expor Subtotal e Endereço extraídos');
  });

  await t.test('7. Bateria Multilíngue 4 Países (Brasil BRL, EUA USD, Espanha EUR, Japão JPY) + /api/ocr JSON padronizado', async () => {
    // Teste 1 – Brasil (pt / BRL / R$ 1.250,50)
    const brRes = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,' + Buffer.from('<svg></svg>').toString('base64'),
      mimeType: 'application/pdf',
      fileName: 'nota-brasil.pdf',
      pdfExtractedText: `
RESTAURANTE SABOR PAULISTA LTDA
CNPJ: 11.222.333/0001-81
Endereço: Avenida Paulista, 1000 - São Paulo/SP
NF-e Nº 0048291
Série: 001
Data de Emissão: 12/11/2026
01 Jantar Corporativo 2 R$ 550,00 R$ 1.100,00
Subtotal: R$ 1.100,00
Valor aproximado dos Tributos: R$ 150,50
Valor Total da Nota: R$ 1.250,50
      `
    });
    const brStd = buildStandardizedOcrPayload(brRes);
    assert.equal(brStd.country, 'BR');
    assert.equal(brStd.language, 'pt');
    assert.equal(brStd.currency, 'BRL');
    assert.equal(brStd.total, 1250.5);
    assert.equal(brStd.subtotal, 1100);
    assert.ok(brStd.address.includes('Avenida Paulista'));

    // Teste 2 – Estados Unidos (en / USD / $1,250.50) com retorno simulado do endpoint /api/ocr
    const origWin = (globalThis as any).window;
    const origFetch = (globalThis as any).fetch;
    (globalThis as any).window = {};
    (globalThis as any).fetch = async () => ({
      ok: true,
      json: async () => ({
        success: true,
        source: 'VISION_API_GEMINI_gemini-2.5-flash',
        data: {
          country: 'Estados Unidos',
          language: 'en',
          establishment: 'Manhattan Grand Hotel Inc.',
          taxId: '12-3456789',
          receiptNumber: 'US-99881',
          date: '2026-11-12',
          currency: 'USD',
          subtotal: 1150.5,
          taxesAmount: 100.0,
          totalAmount: 1250.5,
          originalAmount: 1250.5,
          category: 'Hospedagem',
          address: '350 5th Ave, New York, NY, USA',
          items: [{ description: 'Executive Room 2 nights', quantity: 2, unitPrice: 575.25, totalPrice: 1150.5 }]
        }
      })
    });
    try {
      const usRes = await analyzeReceiptImage({
        imageBase64: 'data:image/jpeg;base64,/9j/4AAQ',
        mimeType: 'image/jpeg',
        fileName: 'receipt-us.jpg'
      });
      const usStd = buildStandardizedOcrPayload(usRes);
      assert.equal(usStd.country, 'US');
      assert.equal(usStd.language, 'en');
      assert.equal(usStd.currency, 'USD');
      assert.equal(usStd.total, 1250.5);
      assert.equal(usStd.category, 'Hospedagem');
    } finally {
      (globalThis as any).window = origWin;
      (globalThis as any).fetch = origFetch;
    }

    // Teste 3 – Espanha (es / EUR / 1.250,50 €)
    const esRes = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,' + Buffer.from('<svg></svg>').toString('base64'),
      mimeType: 'application/pdf',
      fileName: 'factura-espana.pdf',
      pdfExtractedText: `
RESTAURANTE MADRID GOURMET S.L.
NIF: B12345678
Dirección: Calle Gran Vía, 45, Madrid, España
Factura Nº: ES-2026-0091
Fecha de Emisión: 12/11/2026
01 Cena ejecutiva grupo 2 525,00 1.050,00 €
Subtotal: 1.050,00 €
IVA 21%: 200,50 €
Importe Total: 1.250,50 €
      `
    });
    const esStd = buildStandardizedOcrPayload(esRes);
    assert.equal(esStd.country, 'ES');
    assert.equal(esStd.language, 'es');
    assert.equal(esStd.currency, 'EUR');
    assert.equal(esStd.total, 1250.5);
    assert.equal(esStd.subtotal, 1050);

    // Teste 4 – Japão (ja / JPY / ¥125,000)
    const jpRes = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,' + Buffer.from('<svg></svg>').toString('base64'),
      mimeType: 'application/pdf',
      fileName: 'ryoshusho-japan.pdf',
      pdfExtractedText: `
領収書
東京ビジネスホテル株式会社
登録番号: T1234567890123
所在地: 東京都千代田区丸の内1-1-1
伝票番号: JP-2026-7712
2026年11月12日
01 宿泊料金デラックスルーム 2 ¥56,818 ¥113,636
小計: ¥113,636
消費税: ¥11,364
合計金額: ¥125,000
      `
    });
    const jpStd = buildStandardizedOcrPayload(jpRes);
    assert.equal(jpStd.country, 'JP');
    assert.equal(jpStd.language, 'ja');
    assert.equal(jpStd.currency, 'JPY');
    assert.equal(jpStd.total, 125000);
    assert.equal(jpStd.subtotal, 113636);

    // Verifica que o motor Tesseract suporta os 4 idiomas (PT, EN, ES + JPN sob demanda)
    const ocrEngineSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/despesasViagem/services/ocrEngine.ts'),
      'utf8'
    );
    assert.ok(ocrEngineSrc.includes("['por', 'eng', 'spa']"), 'Worker primário deve carregar PT, EN e ES');
    assert.ok(ocrEngineSrc.includes("['jpn', 'eng']"), 'Motor deve suportar OCR Japonês');
  });

  await t.test('8. Regressão Cupom Japonês FOOD SQUARE (￥4,280 / 4,280円) e rejeição de ruído "ME mo"', () => {
    // 1. Garante que ruído de OCR latino ("ME mo") nunca mais seja classificado como Microempresa ("ME")
    const noisy = extractFiscalFieldsFromText('ME mo\n=== --- ===\n???');
    assert.equal(noisy.establishment, undefined, 'Ruído "ME mo" não deve ser aceito como estabelecimento');

    // 2. Comprovante japonês estilo FOOD SQUARE com caracteres japoneses, ￥, 合 計 e itens
    const foodSquareText = `
FOOD SQUARE イオンモール店
領収証
登録番号: T2010001234567
2026年11月12日(木) 13:18
レシートNo. 00419
* 特製弁当 ¥1,280
* 緑茶ペットボトル 2点 ¥320
* フルーツ盛合せ ￥2,680
小 計 ￥3,891
内消費税等 ￥389
合 計 ￥4,280
クレジット
    `;

    const parsed = extractFiscalFieldsFromText(foodSquareText);
    assert.equal(parsed.detectedLanguage, 'ja');
    assert.equal(parsed.currency, 'JPY');
    assert.equal(parsed.issuingCountry, 'Japão');
    assert.equal(parsed.establishment, 'FOOD SQUARE イオンモール店');
    assert.equal(parsed.taxId, 'T2010001234567');
    assert.equal(parsed.receiptNumber, '00419');
    assert.equal(parsed.date, '2026-11-12');
    assert.equal(parsed.time, '13:18');
    assert.equal(parsed.subtotal, 3891);
    assert.equal(parsed.totalAmount, 4280);
    assert.ok(parsed.items && parsed.items.length === 3, `Esperado 3 itens japoneses, obtido ${parsed.items?.length}`);
    assert.equal(parsed.items![0].description, '特製弁当');
    assert.equal(parsed.items![0].totalPrice, 1280);
    assert.equal(parsed.items![1].quantity, 2);
  });

  await t.test('9. Caso Real Japonês: FOOD SQUARE vs ruído "[KIRA", ¥4.200, No. 9014, クレジット e Calendário Reiwa', async () => {
    // 1. Simula OCR real com ruído de logotipo [KIRA na primeira linha e FOOD SQUARE logo abaixo
    const realTicketText = `
[KIRA
FOOD SQUARE
カ ス ミ
領収証
No. 9014
令和6年11月12日(火) 14:32
レジ 0012 担当 鈴木
品名 数量 金額
* おにぎりセット 1点 ¥450
* 幕の内弁当 2点 ¥1,850
* 特選刺身 1点 ¥1,900
小 計 ¥4,200
合 計 (10%対象) ¥4.200
クレジット ¥4.200
お買上点数 4点
登録番号: T1010001000000
    `;

    const parsed = extractFiscalFieldsFromText(realTicketText);

    // Validações determinísticas
    assert.equal(parsed.detectedLanguage, 'ja', 'Idioma deve ser detectado como japonês');
    assert.equal(parsed.currency, 'JPY', 'Moeda deve ser JPY');
    assert.equal(parsed.issuingCountry, 'Japão', 'País deve ser Japão');
    assert.equal(parsed.establishment, 'FOOD SQUARE', 'Deve extrair "FOOD SQUARE" e rejeitar expressamente o ruído "[KIRA"');
    assert.equal(parsed.receiptNumber, '9014', 'Deve extrair o número "9014" a partir de "No. 9014"');
    assert.equal(parsed.date, '2024-11-12', 'Deve converter a data da Era Imperial Reiwa (令和6年 = 2024) para ISO 2024-11-12');
    assert.equal(parsed.time, '14:32', 'Deve extrair horário 14:32');
    assert.equal(parsed.totalAmount, 4200, '¥4.200 em JPY deve ser interpretado como 4200 ienes (milhar sem centavos)');
    assert.equal(parsed.originalAmount, 4200, 'Valor original deve ser preservado como 4200');
    assert.ok(parsed.convertedAmountBrl && parsed.convertedAmountBrl > 0, `Valor convertido para BRL deve ser maior que zero (obtido: ${parsed.convertedAmountBrl})`);
    assert.equal(parsed.paymentMethod, 'Cartão Pessoal', 'クレジット deve ser identificado como pagamento via Cartão');

    // Validação de categoria via inferExpenseCategory
    const category = inferExpenseCategory(parsed.establishment || '');
    assert.equal(category, 'Alimentação', 'FOOD SQUARE deve ser categorizado como Alimentação');

    // Validação da análise completa via analyzeReceiptImage
    const analyzed = await analyzeReceiptImage({
      imageBase64: 'data:image/jpeg;base64,/9j/fake',
      pdfExtractedText: realTicketText,
      fileName: 'recibo-food-square.jpg'
    });
    assert.equal(analyzed.establishment, 'FOOD SQUARE');
    assert.equal(analyzed.category, 'Alimentação');
    assert.equal(analyzed.currency, 'JPY');
    assert.equal(analyzed.originalAmount, 4200);
    assert.equal(analyzed.receiptNumber, '9014');
    assert.equal(analyzed.date, '2024-11-12');
  });

  await t.test('10. Rejeição de ruídos espúrios como "cher", "cashier", "voucher", "ry Ec oa" e nomes de sistema', () => {
    assert.equal(isValidEstablishmentName('cher'), false, '"cher" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('cashier'), false, '"cashier" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('voucher'), false, '"voucher" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('memo'), false, '"memo" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('ME mo'), false, '"ME mo" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('[KIRA'), false, '"[KIRA" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('Seto | ドドド 1'), false, '"Seto | ドドド 1" deve ser expressamente rejeitado');
    assert.equal(isValidEstablishmentName('Seto 1'), false, '"Seto 1" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('Caixa 02'), false, '"Caixa 02" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('ry Ec oa'), false, '"ry Ec oa" deve ser expressamente rejeitado como ruído de OCR');
    assert.equal(isValidEstablishmentName('ec oa'), false, '"ec oa" deve ser rejeitado');
    assert.equal(isValidEstablishmentName('FOOD SQUARE'), true, '"FOOD SQUARE" deve ser aceito');
    assert.equal(isValidEstablishmentName('AUTO POSTO CIDADE LTDA'), true, '"AUTO POSTO CIDADE LTDA" deve ser aceito');

    // Texto com apenas "cher", "Seto | ドドド 1" ou "ry Ec oa" no topo e nenhum estabelecimento válido
    const noiseTicket = `
Seto | ドドド 1
ry Ec oa
cher
0012 3456
12/11/2026
Total R$ 50,00
    `;
    const parsed = extractFiscalFieldsFromText(noiseTicket);
    assert.equal(parsed.establishment, undefined, 'Estabelecimento não deve aceitar "ry Ec oa", "Seto | ドドド 1" nem "cher"');
  });

  await t.test('11. Diferenciação rigorosa: valor não identificado vs zero', async () => {
    const textWithoutAmount = `
RESTAURANTE SABOR DO CAMPO
CNPJ: 12.345.678/0001-90
12/11/2026
Documento Auxiliar de Venda
    `;
    const parsed = extractFiscalFieldsFromText(textWithoutAmount);
    assert.equal(parsed.totalAmount, undefined, 'Documento sem valor não deve retornar número');
    assert.equal(parsed.originalAmount, undefined, 'originalAmount deve ser undefined');

    const analyzed = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;utf8,<svg></svg>',
      pdfExtractedText: textWithoutAmount,
      fileName: 'recibo-sem-valor.jpg'
    });
    assert.equal(analyzed.amountIdentified, false, 'amountIdentified deve ser false');
    assert.equal(analyzed.originalAmount, undefined, 'originalAmount deve ser undefined');
    assert.equal(analyzed.confidence.amount, 0, 'Confiança do valor deve ser 0 quando não identificado');

    const unidentTotal = analyzed.validationSummary?.unidentifiedFields.find(f => f.key === 'totalAmount');
    assert.ok(unidentTotal, 'Campo totalAmount deve constar na lista de campos não identificados');
  });

  await t.test('12. Cupom Japonês FOOD SQUARE com quebra de linha, sem símbolo de iene e pagamento クレジット 4.200', () => {
    const splitTicket = `
FOOD
SQUARE
カスミ
領収証
No. 9014
令和6年11月12日 14:32
レジ 0012
品名 数量 金額
* おにぎりセット 1点 450
* 幕の内弁当 2点 1850
* 特選刺身 1点 1900
小計 4.200
合計 (10%対象) 4.200
クレジット 4.200
お買上点数 4点
登録番号: T1010001000000
    `;

    const parsed = extractFiscalFieldsFromText(splitTicket);
    assert.equal(parsed.establishment, 'FOOD SQUARE', 'Deve unificar FOOD e SQUARE quebrados em linhas diferentes no cabeçalho');
    assert.equal(parsed.totalAmount, 4200, 'Deve extrair 4200 mesmo sem o caractere ¥ explícito na linha de 合計 ou クレジット');
    assert.equal(parsed.originalAmount, 4200);
    assert.equal(parsed.currency, 'JPY');
    assert.equal(parsed.paymentMethod, 'Cartão Pessoal');
    assert.equal(parsed.receiptNumber, '9014');
  });

  await t.test('13. Motor Monetário Independente: Extração robusta nos 4 idiomas obrigatórios (PT, EN, ES, JA)', () => {
    // 13.1 Português
    const ptText = `AUTO POSTO SÃO PAULO
    Gasolina Comum R$ 250,50
    Troca de Óleo R$ 1.000,00
    Subtotal R$ 1.250,50
    Valor Total: R$ 1.250,50
    Cartão Débito`;
    const ptCandidates = extractAllMonetaryCandidates(ptText, 'BRL');
    assert.ok(ptCandidates.length > 0, 'Deve encontrar candidatos em PT');
    assert.equal(ptCandidates[0].amount, 1250.5);
    assert.equal(ptCandidates[0].role, 'TOTAL');

    // 13.2 Inglês
    const enText = `NEW YORK BISTRO LLC
    Steak Dinner $85.00
    Wine Bottle $65.00
    Subtotal $150.00
    Sales Tax 8.875% $13.31
    Grand Total: $163.31
    Visa Credit Card Paid: $163.31`;
    const enCandidates = extractAllMonetaryCandidates(enText, 'USD');
    assert.ok(enCandidates.length > 0, 'Deve encontrar candidatos em EN');
    assert.equal(enCandidates[0].amount, 163.31);
    assert.equal(enCandidates[0].role, 'TOTAL');

    // 13.3 Espanhol
    const esText = `HOTEL MADRID CENTRO SL
    Alojamiento 2 noches € 350,00
    Desayuno buffet € 30,00
    IVA (10%) € 38,00
    Importe Total: € 418,00
    Pago con Tarjeta: € 418,00`;
    const esCandidates = extractAllMonetaryCandidates(esText, 'EUR');
    assert.ok(esCandidates.length > 0, 'Deve encontrar candidatos em ES');
    assert.equal(esCandidates[0].amount, 418.0);
    assert.equal(esCandidates[0].role, 'TOTAL');

    // 13.4 Japonês
    const jaText = `FOOD SQUARE カスミ
    品名 金額
    商品A 1.200
    商品B 3.000
    小計 4.200
    合計 (10%対象) 4.200
    クレジット 4.200`;
    const jaCandidates = extractAllMonetaryCandidates(jaText, 'JPY');
    assert.ok(jaCandidates.length > 0, 'Deve encontrar candidatos em JA');
    assert.equal(jaCandidates[0].amount, 4200);
    assert.equal(jaCandidates[0].role, 'TOTAL');
  });

  await t.test('14. Diferenciação e descarte de preços unitários vs valor total da compra', () => {
    const mixedText = `
    SUPERMERCADO CENTRAL
    001 CAFÉ TORRADO 500G 2 UN x R$ 18,90 = R$ 37,80
    002 AÇÚCAR REFINADO 1KG 3 UN x R$ 4,50 = R$ 13,50
    003 LEITE INTEGRAL 1L 6 UN x R$ 5,20 = R$ 31,20
    Subtotal: R$ 82,50
    Desconto Cupom: R$ 10,00
    TOTAL A PAGAR: R$ 72,50
    `;
    const candidates = extractAllMonetaryCandidates(mixedText, 'BRL');
    assert.ok(candidates.length >= 4, 'Deve identificar múltiplos números monetários');
    // O candidato com maior score deve ser o TOTAL A PAGAR (72.50) e não o subtotal ou preços unitários
    assert.equal(candidates[0].amount, 72.5, 'Candidato principal deve ser 72.50');
    assert.equal(candidates[0].role, 'TOTAL');

    // Verifica que itens unitários (18.90, 4.50, 5.20) receberam papel de ITEM
    const itemCandidates = candidates.filter(c => c.role === 'ITEM');
    assert.ok(itemCandidates.some(c => c.amount === 18.9), '18.90 classificado como ITEM');
    assert.ok(itemCandidates.some(c => c.amount === 4.5), '4.50 classificado como ITEM');
  });

  await t.test('15. Auditoria Técnica Completa: Registro dos 9 passos no log técnico', () => {
    const candidates = extractAllMonetaryCandidates(`
      FOOD SQUARE
      小計 4.200
      合計 4.200
      クレジット 4.200
    `, 'JPY');

    const logs = recordMonetaryTechnicalAudit(candidates, 'JPY', 4200);
    assert.equal(logs.length, 9, 'Deve registrar exatamente as 9 etapas obrigatórias de diagnóstico');

    // Verifica presença de passos essenciais
    assert.ok(logs[0].message.includes('Passo 1/9'), 'Passo 1 presente');
    assert.ok(logs[1].message.includes('Passo 2/9'), 'Passo 2 presente');
    assert.ok(logs[2].message.includes('Passo 3/9'), 'Passo 3 presente');
    assert.ok(logs[3].message.includes('Passo 4/9'), 'Passo 4 presente');
    assert.ok(logs[4].message.includes('Passo 5/9'), 'Passo 5 presente');
    assert.ok(logs[5].message.includes('Passo 6/9'), 'Passo 6 presente');
    assert.ok(logs[6].message.includes('Passo 7/9'), 'Passo 7 presente');
    assert.ok(logs[7].message.includes('Passo 8/9'), 'Passo 8 presente');
    assert.ok(logs[8].message.includes('Passo 9/9'), 'Passo 9 presente');
  });

  await t.test('16. Intervenção Crítica: Documento Japonês FOOD SQUARE com ruído no cabeçalho e total ¥4.200', async () => {
    // Simula cupom real com ruído térmico no topo ("ry Ec oa") e cabeçalho FOOD SQUARE logo abaixo
    const realOcrText = `
    ry Ec oa
    FOOD SQUARE
    カスミ イオンモール店
    領収証
    登録番号: T1010001000000
    レジ 0012  No. 9014
    令和6年11月12日 14:32
    品名 数量 金額
    * 弁当セット 1点 1.200
    * 惣菜パック 2点 1.800
    * 特選デザート 1点 1.200
    小計 4.200
    合計 (10%対象) 4.200
    クレジット 4.200
    お買上点数 4点
    `;

    const parsed = extractFiscalFieldsFromText(realOcrText);
    assert.equal(parsed.establishment, 'FOOD SQUARE', 'Deve rejeitar o ruído "ry Ec oa" e consolidar FOOD SQUARE');
    assert.equal(parsed.currency, 'JPY', 'Moeda deve ser JPY');
    assert.equal(parsed.totalAmount, 4200, 'Total deve ser 4200 ienes (milhar sem centavos)');
    assert.equal(parsed.originalAmount, 4200, 'Original amount deve ser 4200');
    assert.equal(parsed.receiptNumber, '9014', 'Número do recibo deve ser 9014');
    assert.equal(parsed.paymentMethod, 'Cartão Pessoal', 'クレジット deve ser identificado como Cartão');

    const analyzed = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;utf8,<svg></svg>',
      pdfExtractedText: realOcrText,
      fileName: 'comprovante-japones-food-square.jpg'
    });
    assert.equal(analyzed.establishment, 'FOOD SQUARE');
    assert.equal(analyzed.originalAmount, 4200);
    assert.equal(analyzed.currency, 'JPY');
    assert.ok(analyzed.convertedAmountBrl && analyzed.convertedAmountBrl > 0, 'Deve conter valor convertido para BRL');
    assert.equal(analyzed.category, 'Alimentação');
    assert.equal(analyzed.receiptNumber, '9014');
  });
});

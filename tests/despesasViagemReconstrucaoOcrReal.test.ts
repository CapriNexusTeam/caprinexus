import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { extractAllMonetaryCandidates } from '../src/components/despesasViagem/services/monetaryExtractor';
import { CurrencyService } from '../src/components/despesasViagem/services/currencyService';

describe('RECONSTRUÇÃO E APRIMORAMENTO — LEITURA AUTOMÁTICA DE COMPROVANTES FISCAIS', () => {

  it('1. Nota fiscal brasileira em reais (BRL): identificação de estabelecimento, CNPJ, data e valor total', () => {
    const rawNotaBrasil = `
      POSTO GRAAL 125 LTDA
      RODOVIA ANHANGUERA KM 125 - CORDEIROPOLIS - SP
      CNPJ: 12.345.678/0001-90  IE: 123.456.789.000
      --------------------------------------------------
      DANFE NFC-e nº 000145892   Série: 001   Data: 10/11/2026 13:45
      --------------------------------------------------
      ITEM CÓDIGO DESCRIÇÃO QTD UN VL_UNIT VL_TOTAL
      001  1029   REFEICAO BUFFET   1 UN  85,90   85,90
      002  2045   COMBUSTIVEL GAS   1 UN  1.165,00 1.165,00
      --------------------------------------------------
      SUBTOTAL: R$ 1.250,90
      VALOR TOTAL: R$ 1.250,90
      FORMA DE PAGAMENTO: CARTÃO DE CRÉDITO R$ 1.250,90
      CHAVE DE ACESSO: 35261112345678000190650010001458921894567123
    `;

    const parsed = extractFiscalFieldsFromText(rawNotaBrasil);
    const monetary = extractAllMonetaryCandidates(rawNotaBrasil, 'BRL');

    assert.ok(parsed.establishment?.includes('POSTO GRAAL'), `Estabelecimento deve ser reconhecido: ${parsed.establishment}`);
    assert.strictEqual(parsed.cnpj, '12.345.678/0001-90');
    assert.strictEqual(parsed.currency, 'BRL');
    assert.strictEqual(parsed.date, '2026-11-10');
    assert.strictEqual(parsed.receiptNumber, '000145892');
    assert.strictEqual(parsed.totalAmount, 1250.90, 'Valor total deve ser exatamente 1250.90');
    assert.strictEqual(monetary.selectedTotal, 1250.90, 'Motor monetário deve confirmar 1250.90');
  });

  it('2. Cupom fiscal brasileiro (NFC-e / SAT) com pontilhados, múltiplos itens e forma de pagamento', () => {
    const rawCupomSat = `
      PADARIA E CONFEITARIA REAL DE OURINHOS
      CNPJ: 01.234.567/0001-88
      RUA NOVE DE JULHO, 450 - CENTRO - OURINHOS - SP
      EXTRATO Nº: 048912
      EMISSÃO: 14/11/2026 08:30:15
      -------------------------------------------------
      001 7891 PÃO NA CHAPA ................. R$  6,50
      002 7892 CAFÉ COM LEITE ............... R$  5,50
      003 7893 SUCO DE LARANJA .............. R$ 12,00
      -------------------------------------------------
      QTD. TOTAL DE ITENS .......................... 3
      VALOR TOTAL ........................... R$ 24,00
      VALOR A PAGAR ......................... R$ 24,00
      CARTÃO DE CRÉDITO ..................... R$ 24,00
      VALOR PAGO ............................ R$ 24,00
      TRIBUTOS APROXIMADOS (LEI 12.741) ...... R$  3,15
    `;

    const parsed = extractFiscalFieldsFromText(rawCupomSat);
    assert.ok(parsed.establishment?.includes('PADARIA'), `Estabelecimento identificado: ${parsed.establishment}`);
    assert.strictEqual(parsed.cnpj, '01.234.567/0001-88');
    assert.strictEqual(parsed.receiptNumber, '048912');
    assert.strictEqual(parsed.date, '2026-11-14');
    assert.strictEqual(parsed.totalAmount, 24.00, 'Valor total deve ser R$ 24,00');
    assert.strictEqual(parsed.taxesAmount, 3.15, 'Tributos da Lei 12.741 não devem ser confundidos com total');
  });

  it('3. Recibo em inglês com valores em dólares (USD), impostos e gorjeta', () => {
    const rawUsReceipt = `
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

    const parsed = extractFiscalFieldsFromText(rawUsReceipt);
    assert.ok(parsed.establishment?.includes('GRAND HYATT'), `Estabelecimento identificado: ${parsed.establishment}`);
    assert.strictEqual(parsed.currency, 'USD');
    assert.strictEqual(parsed.issuingCountry, 'Estados Unidos');
    assert.strictEqual(parsed.date, '2026-11-08');
    assert.strictEqual(parsed.receiptNumber, 'GH-889145');
    assert.strictEqual(parsed.totalAmount, 1250.90);
    assert.strictEqual(parsed.subtotal, 1100.00);
    assert.strictEqual(parsed.taxesAmount, 150.90);
  });

  it('4. Nota japonesa com valores em ienes (JPY), caracteres Kanji/Kana e valor sem decimais', () => {
    const rawJpReceipt = `
      株式会社 カスミ (フードスクエア)
      登録番号: T1050001000000
      2026年11月03日 18:45
      伝票番号: 00852
      ---------------------------------------
      昼食セット 1点                    ¥2,400
      お茶 1点                            ¥150
      コーヒー 1点                        ¥255
      ---------------------------------------
      小計                              ¥2,805
      消費税 (10%対象)                    ¥280
      合計金額                          ¥3,085
      現計 / クレジット                 ¥3,085
    `;

    const parsed = extractFiscalFieldsFromText(rawJpReceipt);
    assert.strictEqual(parsed.currency, 'JPY');
    assert.strictEqual(parsed.issuingCountry, 'Japão');
    assert.strictEqual(parsed.date, '2026-11-03');
    assert.strictEqual(parsed.totalAmount, 3085, 'Ienes devem ser mantidos sem decimais');
    assert.strictEqual(parsed.subtotal, 2805);
    assert.strictEqual(parsed.taxesAmount, 280);
    assert.strictEqual(parsed.taxId, 'T1050001000000');
  });

  it('5. PDF com texto selecionável: extração íntegra de todos os campos fiscais', () => {
    const digitalPdfText = `
      --- Página 1 ---
      DISTRIBUIDORA DE ALIMENTOS PAULISTA LTDA
      AV PAULISTA, 1000 - BELA VISTA - SAO PAULO - SP
      CNPJ: 33.444.555/0001-66
      DANFE - DOCUMENTO AUXILIAR DA NF-E
      Nº 000.045.192 SÉRIE 1
      DATA DE EMISSÃO: 12/11/2026
      VALOR TOTAL DOS PRODUTOS: R$ 450,00
      VALOR DO FRETE: R$ 0,00
      VALOR TOTAL DA NOTA: R$ 450,00
      FORMA DE PAGAMENTO: BOLETO / FATURADO
    `;

    const parsed = extractFiscalFieldsFromText(digitalPdfText);
    assert.ok(parsed.establishment?.includes('DISTRIBUIDORA DE ALIMENTOS'));
    assert.strictEqual(parsed.cnpj, '33.444.555/0001-66');
    assert.strictEqual(parsed.totalAmount, 450.00);
    assert.strictEqual(parsed.date, '2026-11-12');
    assert.strictEqual(parsed.receiptNumber, '000.045.192');
  });

  it('6. PDF digitalizado / comprovante térmico com data de 2 dígitos no ano (15/11/26)', () => {
    const doc2DigitYear = `
      RESTAURANTE BOM SABOR
      CNPJ: 23.456.789/0001-01
      Extrato No. 04512
      Emissao: 15/11/26 13:20
      VALOR TOTAL R$ 85,90
      VALOR PAGO R$ 85,90
    `;

    const parsed = extractFiscalFieldsFromText(doc2DigitYear);
    assert.strictEqual(parsed.establishment, 'RESTAURANTE BOM SABOR');
    assert.strictEqual(parsed.date, '2026-11-15', 'Ano de 2 dígitos 26 deve ser convertido para 2026');
    assert.strictEqual(parsed.totalAmount, 85.90);
    assert.strictEqual(parsed.receiptNumber, '04512');
  });

  it('7. Fotografia de nota real feita pelo celular (Quinta do Marques - OCR real com imperfeições)', () => {
    const rawOcrQuintaDoMarques = `QUINTA DO MARQUES
oque - 18.132-80:
DANFE NFC-e
Auxiliar da Nota Fiscal de Vonsusidor Eletruni
pp Ui)
DESCIOTDIUNIVL UNIDESCIVI: 17TEM
0D DESL
Agua HINERAL 500 HM 1.000 UM % 9,90 = 9,60
7) SELF SERVICE 4 MARQUES K. 0,670-KG 137,90 = 92,39
Sos NATURAIS DIVERSOS. 1,000 UM x y
ERUICE O MARQUES K 0,490 KG x 137,90 = 6
a i 2,000 UN x 3.50 0
R$ 195,36
peso RE 195 36
Valor TOTAL: R$ 19,3
artao de Credito fy 199,J0
servacoes da Contribuinte
8 PIOKiRad0 dos Tributos deste Cupom R$ 62,4
: é Lei Fed, 12.741/2012)
CONSUMIDOR NAO IDENTIFICADO
Not 000108762 Serie; 007
Enissan; 17/09/2026 12:06:10`;

    const parsed = extractFiscalFieldsFromText(rawOcrQuintaDoMarques);
    assert.strictEqual(parsed.establishment, 'QUINTA DO MARQUES', 'Deve identificar a Razão Social no cabeçalho');
    assert.strictEqual(parsed.totalAmount, 195.36, 'Deve extrair o total real de R$ 195,36');
    assert.strictEqual(parsed.date, '2026-09-17', 'Deve extrair a data real mesmo com typo Enissan');
    assert.strictEqual(parsed.receiptNumber, '108762', 'Deve extrair o número da nota Not 000108762');
    assert.strictEqual(parsed.series, '007');
    assert.strictEqual(parsed.taxesAmount, 62.4);
  });

  it('8. Documento com baixa qualidade / ruído: campos vazios não inventam dados fictícios', () => {
    const noisyText = `
      [ILEGÍVEL]
      *** BORRADO ***
      VALOR TOTAL: R$ 98,50
      DATA: 05/11/2026
    `;

    const parsed = extractFiscalFieldsFromText(noisyText);
    assert.strictEqual(parsed.totalAmount, 98.50);
    assert.strictEqual(parsed.date, '2026-11-05');
    // Campos que estavam ilegíveis não devem conter dados inventados
    assert.strictEqual(parsed.cnpj, undefined, 'CNPJ não deve ser inventado se não existe no documento');
    assert.strictEqual(parsed.receiptNumber, undefined, 'Número não deve ser inventado');
  });

  it('9. Conversão cambial internacional automática com taxas oficiais', () => {
    const usdConverted = CurrencyService.convertAmount(100, 'USD');
    assert.strictEqual(usdConverted.currency, 'USD');
    assert.ok(usdConverted.convertedAmountBrl > 500, 'USD deve converter para BRL com taxa oficial');

    const jpyConverted = CurrencyService.convertAmount(3000, 'JPY');
    assert.strictEqual(jpyConverted.currency, 'JPY');
    assert.ok(jpyConverted.convertedAmountBrl > 0, 'JPY deve converter para BRL com taxa oficial');
  });
});

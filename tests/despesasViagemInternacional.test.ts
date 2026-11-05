import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText, parseLocaleAmount } from '../src/components/despesasViagem/services/pdfService';
import { CurrencyService } from '../src/components/despesasViagem/services/currencyService';
import { inferExpenseCategory } from '../src/components/despesasViagem/services/receiptScanner';

describe('Módulo Despesas de Viagem — Suporte Internacional (Idiomas, Moedas e Câmbio Auditável)', () => {

  it('1. Deve extrair corretamente nota fiscal em Alemão (Rechnung) na Alemanha em Euro (EUR)', () => {
    const textoRechnung = `
Muster Hotel & Restaurant GmbH
Alexanderplatz 1, 10178 Berlin, Deutschland
USt-IdNr.: DE123456789

RECHNUNG
Rechnungs-Nr.: RE-2026-987
Rechnungsdatum: 04.11.2026

Pos  Beschreibung            Menge   Einzelpreis   Gesamt
01   Übernachtung Deluxe         2       180,00    360,00
02   Abendessen Restaurant       1        65,50     65,50

MwSt 19%: 80,85 €
Gesamtbetrag: 425,50 €
Zahlungsart: Corporate Visa
`;

    const parsed = extractFiscalFieldsFromText(textoRechnung);

    assert.strictEqual(parsed.detectedLanguage, 'de');
    assert.strictEqual(parsed.currency, 'EUR');
    assert.strictEqual(parsed.issuingCountry, 'Alemanha');
    assert.strictEqual(parsed.originalAmount, 425.50);
    assert.strictEqual(parsed.receiptNumber, 'RE-2026-987');
    assert.strictEqual(parsed.taxId, 'DE123456789');
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
    assert.ok(parsed.convertedAmountBrl && parsed.convertedAmountBrl > 425.50);
    assert.ok(parsed.exchangeRate && parsed.exchangeRate > 0);
  });

  it('2. Deve extrair fatura em Francês (Facture) na França em Euro (EUR)', () => {
    const textoFacture = `
Brasserie Le Marais SARL
15 Rue de Rivoli, 75004 Paris, France
TVA: FR12345678901

FACTURE
Facture N°: FAC-2026-45
Date de facturation: 04/11/2026

01 Dîner d'affaires 2 45,00 90,00
TVA 20%: 18,00 €
Total TTC: 108,00 €
Paiement: Carte Bancaire
`;

    const parsed = extractFiscalFieldsFromText(textoFacture);

    assert.strictEqual(parsed.detectedLanguage, 'fr');
    assert.strictEqual(parsed.currency, 'EUR');
    assert.strictEqual(parsed.issuingCountry, 'França');
    assert.strictEqual(parsed.originalAmount, 108.00);
    assert.strictEqual(parsed.receiptNumber, 'FAC-2026-45');
    assert.strictEqual(parsed.taxId, 'FR12345678901');
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
  });

  it('3. Deve extrair fatura em Italiano (Fattura) na Itália em Euro (EUR)', () => {
    const textoFattura = `
Ristorante Bella Napoli SRL
Via Toledo 12, Napoli, Italia
Partita IVA: IT12345678901

FATTURA
Fattura N.: FAT-9988
Data emissione: 04/11/2026

01 Pranzo di lavoro 1 85,50 85,50
IVA 10%: 8,55 €
Importo Totale: 94,05 €
`;

    const parsed = extractFiscalFieldsFromText(textoFattura);

    assert.strictEqual(parsed.detectedLanguage, 'it');
    assert.strictEqual(parsed.currency, 'EUR');
    assert.strictEqual(parsed.issuingCountry, 'Itália');
    assert.strictEqual(parsed.originalAmount, 94.05);
    assert.strictEqual(parsed.receiptNumber, 'FAT-9988');
    assert.strictEqual(parsed.taxId, 'IT12345678901');
    assert.strictEqual(parsed.date, '2026-11-04');
  });

  it('4. Deve extrair comprovante em Holandês (Factuur) na Holanda em Euro (EUR)', () => {
    const textoFactuur = `
Amsterdam Hotel Express BV
Damrak 50, Amsterdam, Nederland
BTW-nummer: NL123456789B01

FACTUUR
Factuurnummer: FACT-2026-001
Factuurdatum: 04-11-2026

01 Overnachting kamer 1 150,00 150,00
BTW 21%: 31,50 €
Totaalbedrag: 181,50 €
`;

    const parsed = extractFiscalFieldsFromText(textoFactuur);

    assert.strictEqual(parsed.detectedLanguage, 'nl');
    assert.strictEqual(parsed.currency, 'EUR');
    assert.strictEqual(parsed.issuingCountry, 'Holanda');
    assert.strictEqual(parsed.originalAmount, 181.50);
    assert.strictEqual(parsed.receiptNumber, 'FACT-2026-001');
    assert.strictEqual(parsed.taxId, 'NL123456789B01');
    assert.strictEqual(parsed.date, '2026-11-04');
  });

  it('5. Deve extrair fatura americana em Dólar (USD) com formatação 1,250.50 e EIN', () => {
    const textoUs = `
Marriott International Hotel
10400 Fernwood Road, Bethesda, MD 20817, USA
Tax ID / EIN: 52-0885950

INVOICE
Invoice Number: INV-998877
Date: 11/04/2026

01 Room Lodging 2 120.00 240.00
02 Breakfast Buffet 2 25.00 50.00
Sales Tax: 23.20 $
Total Amount: $ 1,250.50
`;

    const parsed = extractFiscalFieldsFromText(textoUs);

    assert.strictEqual(parsed.detectedLanguage, 'en');
    assert.strictEqual(parsed.currency, 'USD');
    assert.strictEqual(parsed.issuingCountry, 'Estados Unidos');
    assert.strictEqual(parsed.originalAmount, 1250.50);
    assert.strictEqual(parsed.receiptNumber, 'INV-998877');
    assert.strictEqual(parsed.taxId, '52-0885950');
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
  });

  it('6. Deve extrair fatura na Suíça em Franco Suíço (CHF) com separador de milhar por apóstrofo 1\'250.50 e CHE VAT', () => {
    const textoChf = `
Grand Hotel Zurich AG
Bahnhofstrasse 10, 8001 Zurich, Switzerland
CHE-123.456.789 MWST

QUITTUNG / RECEIPT
Beleg-Nr.: BELEG-7766
Datum: 04.11.2026

01 Executive Suite 1 1250.50 1250.50
MWST 7.7%: 96.25 CHF
Gesamtbetrag: CHF 1'250.50
`;

    const parsed = extractFiscalFieldsFromText(textoChf);

    assert.strictEqual(parsed.currency, 'CHF');
    assert.strictEqual(parsed.issuingCountry, 'Suíça');
    assert.strictEqual(parsed.originalAmount, 1250.50);
    assert.strictEqual(parsed.receiptNumber, 'BELEG-7766');
    assert.strictEqual(parsed.taxId, 'CHE-123.456.789 MWST');
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
  });

  it('7. Deve extrair recibo fiscal japonês (領収書) em Ienes (JPY) sem casas decimais e com Qualified Invoice No.', () => {
    const textoJp = `
株式会社 ホテル東京
東京都港区赤坂1-1-1
登録番号: T1234567890123

領収書
伝票番号: JP-2026-888
発行日: 2026年11月04日

01 宿泊代 1 12500 12500
合計金額: ¥ 12,500
`;

    const parsed = extractFiscalFieldsFromText(textoJp);

    assert.strictEqual(parsed.detectedLanguage, 'ja');
    assert.strictEqual(parsed.currency, 'JPY');
    assert.strictEqual(parsed.issuingCountry, 'Japão');
    assert.strictEqual(parsed.originalAmount, 12500);
    assert.strictEqual(parsed.receiptNumber, 'JP-2026-888');
    assert.strictEqual(parsed.taxId, 'T1234567890123');
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
  });

  it('8. Deve extrair nota fiscal mexicana em Peso Mexicano (MXN) com RFC', () => {
    const textoMxn = `
Restaurante El Cardenal SA de CV
Palma 23, Centro Historico, Ciudad de Mexico, Mexico
RFC: CAR8405029D8

FACTURA
Folio Fiscal: MXN-5544
Fecha: 04/11/2026

01 Consumo de Alimentos 1 850.50 850.50
IVA 16%: 136.08
Total: MEX$ 850.50
`;

    const parsed = extractFiscalFieldsFromText(textoMxn);

    assert.strictEqual(parsed.currency, 'MXN');
    assert.strictEqual(parsed.issuingCountry, 'México');
    assert.strictEqual(parsed.originalAmount, 850.50);
    assert.strictEqual(parsed.taxId, 'CAR8405029D8');
    assert.strictEqual(parsed.isForeignCurrency, true);
  });

  it('9. O CurrencyService deve calcular a conversão cambial preservando valor e moeda originais sem substituição', () => {
    const origAmount = 150.00;
    const conversion = CurrencyService.convertAmount(origAmount, 'USD');

    assert.strictEqual(conversion.originalAmount, 150.00);
    assert.strictEqual(conversion.currency, 'USD');
    assert.strictEqual(conversion.currencySymbol, 'US$');
    assert.ok(conversion.exchangeRate > 0);
    assert.ok(conversion.convertedAmountBrl > 150.00);
    assert.strictEqual(conversion.convertedAmountBrl, Number((150.00 * conversion.exchangeRate).toFixed(2)));

    // Formatação cultural
    const formatted = CurrencyService.formatCurrencyLocale(1250.50, 'USD');
    assert.ok(formatted.includes('1,250.50') || formatted.includes('1250.50'));

    const formattedEur = CurrencyService.formatCurrencyLocale(1250.50, 'EUR');
    assert.ok(formattedEur.includes('1.250,50') || formattedEur.includes('1250,50'));
  });

  it('10. Deve classificar categorias de despesa multilíngues com precisão', () => {
    assert.strictEqual(inferExpenseCategory('Brauhaus München'), 'Alimentação');
    assert.strictEqual(inferExpenseCategory('Boulangerie Parisienne'), 'Alimentação');
    assert.strictEqual(inferExpenseCategory('Trattoria da Luigi'), 'Alimentação');
    assert.strictEqual(inferExpenseCategory('Grand Hotel Zurich'), 'Hospedagem');
    assert.strictEqual(inferExpenseCategory('Aparthotel Berlin'), 'Hospedagem');
    assert.strictEqual(inferExpenseCategory('Aral Tankstelle'), 'Combustível');
    assert.strictEqual(inferExpenseCategory('Station-service Total'), 'Combustível');
    assert.strictEqual(inferExpenseCategory('Deutsche Bahn Zug'), 'Transporte');
    assert.strictEqual(inferExpenseCategory('SNCF Train TGV'), 'Transporte');
    assert.strictEqual(inferExpenseCategory('Parkhaus Zentrum'), 'Estacionamento');
  });

  it('11. Deve fazer o parse correto de valores com diferentes convenções de separadores de milhar e decimal', () => {
    assert.strictEqual(parseLocaleAmount('1,250.50', 'USD'), 1250.50);
    assert.strictEqual(parseLocaleAmount('1.250,50', 'EUR'), 1250.50);
    assert.strictEqual(parseLocaleAmount("1'250.50", 'CHF'), 1250.50);
    assert.strictEqual(parseLocaleAmount('1 250,50', 'EUR'), 1250.50);
    assert.strictEqual(parseLocaleAmount('12,500', 'JPY'), 12500);
    assert.strictEqual(parseLocaleAmount('85,50', 'BRL'), 85.50);
  });

  it('12. Deve extrair nota fiscal chinesa (增值税普通发票) em Yuan/RMB (CNY) com USCC e valor', () => {
    const textoZh = `
北京华联综合超市股份有限公司
统一社会信用代码：91110108MA00123456
发票号码：202688990011
开票日期：2026年11月04日

01 商务午餐及茶饮 1 185.00 185.00
税额：11.10
价税合计（小写）：¥196.10
微信支付
`;

    const parsed = extractFiscalFieldsFromText(textoZh);

    assert.strictEqual(parsed.detectedLanguage, 'zh');
    assert.strictEqual(parsed.currency, 'CNY');
    assert.strictEqual(parsed.issuingCountry, 'China');
    assert.strictEqual(parsed.originalAmount, 196.10);
    assert.strictEqual(parsed.date, '2026-11-04');
    assert.strictEqual(parsed.isForeignCurrency, true);
    assert.ok(parsed.convertedAmountBrl && parsed.convertedAmountBrl > 0);
  });
});

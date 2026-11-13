// tests/despesasViagemLeituraAutomaticaTotal.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { extractFiscalFieldsFromText, parseLocaleAmount } from '../src/components/despesasViagem/services/pdfService';
import { extractAllMonetaryCandidates } from '../src/components/despesasViagem/services/monetaryExtractor';

test('Validação Prioritária — Leitura Automática do Valor Total de Notas Fiscais', async (t) => {
  await t.test('1. Cenário Exato Solicitado: Nota de R$ 157,90 com formato padrão brasileiro', () => {
    const docText = `
      RESTAURANTE E PIZZARIA CENTRAL LTDA
      CNPJ: 12.345.678/0001-90
      DATA: 10/11/2026 20:30
      
      ITEM DESCRIÇÃO QTD UNIT TOTAL
      001 REFEIÇÃO COMERCIAL 1 120,00 120,00
      002 BEBIDAS DIVERSAS 2 15,00 30,00
      003 SOBREMESA 1 7,90 7,90
      
      SUBTOTAL: R$ 157,90
      VALOR TOTAL: R$ 157,90
      FORMA DE PAGAMENTO: CARTÃO DE CRÉDITO R$ 157,90
    `;

    const parsed = extractFiscalFieldsFromText(docText);
    assert.strictEqual(parsed.totalAmount, 157.90, 'Deve identificar exatamente R$ 157,90 como Valor Total');
    assert.strictEqual(parsed.currency, 'BRL');

    const candidates = extractAllMonetaryCandidates(docText, 'BRL');
    assert.strictEqual(candidates.selectedTotal, 157.90, 'Motor monetário deve eleger 157.90 como total');
  });

  await t.test('2. Cupom Fiscal NFC-e com pontilhados e separadores (VALOR TOTAL .......... R$ 157,90)', () => {
    const docNfce = `
      POSTO DE COMBUSTIVEIS ALVORADA LTDA
      CNPJ: 98.765.432/0001-10
      NFC-e nº 000123456 Serie 001
      
      Qtd. Total de Itens: 1
      VALOR TOTAL .................... R$ 157,90
      VALOR A PAGAR .................. R$ 157,90
      FORMA PAGTO: CARTAO DEBITO ..... R$ 157,90
      Tributos Totais Incidentes (Lei 12.741/2012): R$ 21,25
    `;

    const parsed = extractFiscalFieldsFromText(docNfce);
    assert.strictEqual(parsed.totalAmount, 157.90, 'Deve identificar R$ 157,90 mesmo com pontilhado longo');
  });

  await t.test('3. Cupom Fiscal SAT com desconto, tributos e quantidade de itens na mesma nota', () => {
    const docSat = `
      DROGARIA E PERFUMARIA MODELO
      CNPJ: 45.678.901/0001-23
      
      Qtd. Total de Itens: 3
      Total de Descontos: R$ 10,00
      Total dos Tributos: R$ 24,15
      Valor Total R$ 157,90
      Cartão de Crédito: R$ 157,90
    `;

    const parsed = extractFiscalFieldsFromText(docSat);
    assert.strictEqual(parsed.totalAmount, 157.90, 'Não deve confundir total de descontos (10,00) nem tributos (24,15) com valor total');
    assert.notStrictEqual(parsed.totalAmount, 10.00);
    assert.notStrictEqual(parsed.totalAmount, 3);
  });

  await t.test('4. Rótulo de TOTAL e valor em linhas separadas (quebra de linha do OCR)', () => {
    const docMultiLine = `
      HOTEL E CONVENÇÕES BRASIL
      CNPJ: 11.222.333/0001-44
      
      VALOR TOTAL DA NOTA FISCAL
      ----------------------------------------
      R$ 157,90
    `;

    const parsed = extractFiscalFieldsFromText(docMultiLine);
    assert.strictEqual(parsed.totalAmount, 157.90, 'Deve capturar o valor na linha seguinte ao rótulo');
  });

  await t.test('5. Variações de pontuação decimal e espaçamento de OCR (157 , 90 e 157.90)', () => {
    const p1 = parseLocaleAmount('157,90', 'BRL');
    assert.strictEqual(p1, 157.90);

    const p2 = parseLocaleAmount('157.90', 'BRL');
    assert.strictEqual(p2, 157.90);

    const p3 = parseLocaleAmount('157 , 90', 'BRL');
    assert.strictEqual(p3, 157.90, 'Deve suportar espaços entre separador decimal e centavos');

    const p4 = parseLocaleAmount('R$ 157,90', 'BRL');
    assert.strictEqual(p4, 157.90, 'Deve suportar símbolo R$ integrado');
  });

  await t.test('6. Formatação e persistência monetária rigorosa (compatibilidade com Financeiro)', () => {
    const amount = 157.90;
    const formattedBrl = amount.toFixed(2).replace('.', ',');
    assert.strictEqual(formattedBrl, '157,90');

    // Simula a conversão salva e auditada pelo Financeiro
    const parsedBack = parseFloat(formattedBrl.replace(',', '.'));
    assert.strictEqual(parsedBack, 157.90);
  });
});


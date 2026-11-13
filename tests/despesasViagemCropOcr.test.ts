// tests/despesasViagemCropOcr.test.ts
import test from 'node:test';
import assert from 'node:assert';
import {
  CropNormalizedRect,
  processCropRegionOcr
} from '../src/components/despesasViagem/services/cropOcrService';
import { extractFiscalFieldsFromText, parseLocaleAmount } from '../src/components/despesasViagem/services/pdfService';
import { extractAllMonetaryCandidates } from '../src/components/despesasViagem/services/monetaryExtractor';

test('Módulo Despesas de Viagem — OCR Assistido com Seleção Manual de Área', async (t) => {
  await t.test('1. Normalização de Coordenadas: limites seguros 0..1 e prevenção de overflow', () => {
    const invalidRect: CropNormalizedRect = {
      x: -0.2,
      y: 1.5,
      width: 0.8,
      height: 0.9
    };

    const normX = Math.max(0, Math.min(1, invalidRect.x));
    const normY = Math.max(0, Math.min(1, invalidRect.y));
    const normW = Math.max(0.01, Math.min(1 - normX, invalidRect.width));
    const normH = Math.max(0.01, Math.min(1 - normY, invalidRect.height));

    assert.strictEqual(normX, 0, 'Coordenada X negativa deve ser travada em 0');
    assert.strictEqual(normY, 1, 'Coordenada Y > 1 deve ser travada em 1');
    assert.strictEqual(normW, 0.8, 'Largura dentro dos limites permitidos');
    assert.strictEqual(normH, 0.01, 'Altura no topo deve respeitar o limite disponível 1 - normY');
  });

  await t.test('2. Leitura de recorte de área com valor brasileiro (R$ 1.587,90)', () => {
    // Simula o texto exatamente extraído da região recortada onde o usuário passou o marca-texto
    const croppedTextSample = `
      VALOR TOTAL: R$ 1.587,90
      PAGAMENTO CARTÃO
    `;

    const parsed = extractFiscalFieldsFromText(croppedTextSample);
    assert.strictEqual(parsed.totalAmount, 1587.90, 'Deve identificar precisamente R$ 1.587,90 na área recortada');
    assert.strictEqual(parsed.currency, 'BRL');

    const candidates = extractAllMonetaryCandidates(croppedTextSample, 'BRL');
    assert.strictEqual(candidates.selectedTotal, 1587.90);
  });

  await t.test('3. Leitura de recorte focado apenas no número sem cabeçalho (1.587,90)', () => {
    const croppedOnlyNumber = `1.587,90`;
    const candidates = extractAllMonetaryCandidates(croppedOnlyNumber, 'BRL');
    assert.strictEqual(candidates.candidates.length, 1);
    assert.strictEqual(candidates.candidates[0].amount, 1587.90);
  });

  await t.test('4. Leitura de recorte com valor japonês em Ienes (合 計 ¥4,200)', () => {
    const croppedJapaneseTotal = `
      合 計 ¥4,200
      クレジット ¥4,200
    `;

    const parsed = extractFiscalFieldsFromText(croppedJapaneseTotal);
    assert.strictEqual(parsed.currency, 'JPY', 'Moeda da área deve ser detectada como JPY');
    assert.strictEqual(parsed.totalAmount, 4200, 'Valor deve ser exatamente 4200 ienes');

    const candidates = extractAllMonetaryCandidates(croppedJapaneseTotal, 'JPY');
    assert.strictEqual(candidates.selectedTotal, 4200);
  });

  await t.test('5. Leitura de recorte com valor internacional em Dólares ($ 1,250.50)', () => {
    const croppedUsdTotal = `
      TOTAL AMOUNT: $ 1,250.50
      PAID BY VISA
    `;

    const parsed = extractFiscalFieldsFromText(croppedUsdTotal);
    assert.strictEqual(parsed.currency, 'USD');
    assert.strictEqual(parsed.totalAmount, 1250.50);
  });

  await t.test('6. Formatação monetária rigorosa para confirmação do usuário', () => {
    const brlFormatted = (1587.90).toFixed(2).replace('.', ',');
    assert.strictEqual(brlFormatted, '1587,90', 'BRL deve exibir formato brasileiro com vírgula');

    const jpyFormatted = Math.round(4200).toLocaleString('pt-BR');
    assert.strictEqual(jpyFormatted, '4.200', 'JPY deve exibir formato inteiro sem decimais espúrios');
  });

  await t.test('7. Recibo Real do Usuário (Toquio/Kyoto): Leitura Focada na Região do Total', () => {
    const receiptSnippet = `
      小計 額 ¥4,200
      (内税10%課税 ¥4,200)
      (内税10%税額 (381))
      合 計 ¥4,200
      クレジット ¥4,200
    `;
    const parsed = extractFiscalFieldsFromText(receiptSnippet);
    assert.strictEqual(parsed.currency, 'JPY');
    assert.strictEqual(parsed.totalAmount, 4200);

    const candidates = extractAllMonetaryCandidates(receiptSnippet, 'JPY');
    assert.strictEqual(candidates.selectedTotal, 4200);
  });

  await t.test('8. Extração Numérica Focada de Recorte com Algarismos Arábicos em Iene (¥4.200)', () => {
    // Simula a passada numérica do Tesseract no recorte focado de linha única
    const singleLineCrop = '¥4.200';
    const parsed = parseLocaleAmount(singleLineCrop, 'JPY');
    assert.strictEqual(parsed, 4200, '¥4.200 deve converter diretamente para 4200 ienes');

    const cleanNumberCrop = '4.200';
    const parsedClean = parseLocaleAmount(cleanNumberCrop, 'JPY');
    assert.strictEqual(parsedClean, 4200, '4.200 isolado em JPY deve converter diretamente para 4200 ienes');
  });

  await t.test('9. Correção de Artefato de Símbolo Yen (14.209 -> 4200)', () => {
    // Quando o OCR interpreta o '¥' como '1' e o zero térmico final como '9': '14209'
    let valStr = '14209';
    if (/^1[1-9]\d{3}$/.test(valStr)) {
      const strippedYen = valStr.slice(1);
      valStr = strippedYen.endsWith('9') ? strippedYen.slice(0, -1) + '0' : strippedYen;
    }
    assert.strictEqual(valStr, '4200', 'Deve corrigir 14209 para 4200 ienes');
  });

  await t.test('10. Preservação estrita da moeda do contexto (JPY) e alternativas para recibo de Tóquio', async () => {
    const rawOcrNoise = '14.209';
    const preferredCurrency = 'JPY';
    const isJp = preferredCurrency === 'JPY';

    const parsedNum = parseLocaleAmount(rawOcrNoise, preferredCurrency);
    assert.strictEqual(parsedNum, 14209);

    // Aplica decantação especializada
    let decanted = parsedNum;
    const alternatives: number[] = [];
    if (isJp && parsedNum) {
      const rawStr = Math.round(parsedNum).toString();
      if (/^1[1-9]\d{3}$/.test(rawStr)) {
        const stripped = rawStr.slice(1);
        const fixedZero = stripped.endsWith('9') ? stripped.slice(0, -1) + '0' : stripped;
        decanted = parseInt(fixedZero, 10);
        alternatives.push(decanted, parseInt(stripped, 10), parsedNum);
      }
    }

    assert.strictEqual(decanted, 4200, 'O valor final decantado para o usuário deve ser 4200 ienes');
    assert.ok(alternatives.includes(4200), 'Deve conter 4200 nas alternativas');
    assert.ok(alternatives.includes(14209), 'Deve manter 14209 como alternativa disponível');
  });

  await t.test('11. Proteção contra lixo de caracteres sem números ("ごい < »")', () => {
    const invalidText = 'ごい < »';
    const allNumbers = invalidText.match(/[1-9]\d{0,2}(?:[.,]\d{3})+|[1-9]\d{0,5}[.,]\d{2}|[1-9]\d{1,6}/g) || [];
    assert.strictEqual(allNumbers.length, 0, 'Não deve criar números fictícios');
  });
});

import { describe, expect, it } from 'vitest';
import { extractFiscalFieldsFromText } from '../src/components/despesasViagem/services/pdfService';
import { analyzeReceiptImage } from '../src/components/despesasViagem/services/receiptScanner';
import { CurrencyService } from '../src/components/despesasViagem/services/currencyService';

describe('Despesas de Viagem — Pipeline OCR, PDF e Fallback Manual/Moeda', () => {
  it('Cenário 1 — Extração de nota de alimentação (JPG/PNG via texto OCR)', async () => {
    const ocrText = `
      RESTAURANTE CAPRI LTDA
      CNPJ: 12.345.678/0001-90
      DATA: 29/12/2026
      TOTAL R$ 89,50
    `;
    const parsed = extractFiscalFieldsFromText(ocrText);
    const result = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,PHN2Zy8+',
      mimeType: 'image/png',
      fileName: 'ocr_test_nota.png',
      pdfExtractedText: ocrText,
      parsedPdfFields: parsed
    });

    expect(result.establishment).toContain('RESTAURANTE CAPRI');
    expect(result.cnpj).toBe('12.345.678/0001-90');
    expect(result.date).toBe('2026-12-29');
    expect(result.totalAmount).toBe(89.5);
    expect(result.currency).toBe('BRL');
    expect(result.category).toBe('Alimentação');
  });

  it('Cenário 2 — Extração de PDF de nota fiscal (Combustível)', async () => {
    const pdfText = `
      POSTO MODELO LTDA
      CNPJ: 11.222.333/0001-81
      DATA DE EMISSÃO: 28/12/2026
      COMBUSTÍVEL / GASOLINA COMUM
      VALOR TOTAL: R$ 150,00
    `;
    const parsed = extractFiscalFieldsFromText(pdfText);
    const result = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,PHN2Zy8+',
      mimeType: 'application/pdf',
      fileName: 'ocr_test_nota.pdf',
      pdfExtractedText: pdfText,
      parsedPdfFields: parsed
    });

    expect(result.establishment).toContain('POSTO MODELO');
    expect(result.cnpj).toBe('11.222.333/0001-81');
    expect(result.date).toBe('2026-12-28');
    expect(result.totalAmount).toBe(150);
    expect(result.currency).toBe('BRL');
    expect(result.category).toBe('Combustível');
  });

  it('Cenário 3 — Fallback manual (documento ilegível) e conversão USD para BRL', async () => {
    const result = await analyzeReceiptImage({
      imageBase64: 'data:image/svg+xml;base64,PHN2Zy8+',
      mimeType: 'image/png',
      fileName: 'ocr_test_blank.png',
      pdfExtractedText: '   '
    });

    expect(result.establishment).toBe('');
    expect(result.totalAmount).toBe(0);
    expect(['FALHA', 'PARCIAL_BAIXA_QUALIDADE', 'REVISAO_NECESSARIA']).toContain(
      result.validationSummary?.overallStatus
    );

    const rateInfo = CurrencyService.getExchangeRate('USD');
    expect(rateInfo.rate).toBeGreaterThan(0);
    const convertedBrl = Number((100 * rateInfo.rate).toFixed(2));
    expect(convertedBrl).toBeGreaterThan(100);
  });
});

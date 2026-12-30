import { describe, it, expect } from 'vitest';
import fs from 'fs';
import pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';
import {
  parsePdfRecord,
  groupPdfRecords,
  extractTableVehiclesAndContainer,
  extractCavaloAndTrailer,
  PdfExtractedRecord
} from '../src/components/patioLogistica/pdfParserService';

interface ComparativoItem {
  campo: string;
  valorOriginal: string;
  valorExtraido: string;
  resultado: 'CORRETO' | 'INCORRETO';
}

function imprimirTabelaComparativa(cenario: string, comparativo: ComparativoItem[]) {
  console.log(`\n========================================================================================`);
  console.log(`TABELA COMPARATIVA DE EXTRAÇÃO — ${cenario}`);
  console.log(`========================================================================================`);
  console.log(`| ${'Campo'.padEnd(24)} | ${'Valor no PDF original'.padEnd(34)} | ${'Valor extraído'.padEnd(30)} | ${'Resultado'.padEnd(10)} |`);
  console.log(`|${'-'.repeat(26)}|${'-'.repeat(36)}|${'-'.repeat(32)}|${'-'.repeat(12)}|`);
  comparativo.forEach(item => {
    console.log(
      `| ${item.campo.padEnd(24)} | ${item.valorOriginal.padEnd(34)} | ${item.valorExtraido.padEnd(30)} | ${item.resultado.padEnd(10)} |`
    );
  });
  console.log(`========================================================================================\n`);
}

async function extrairTextoPdfReal(caminho: string): Promise<string> {
  const bytes = fs.readFileSync(caminho);
  const doc = await pdfjsLib.getDocument({ data: new Uint8Array(bytes) }).promise;
  let fullText = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const items = (content.items || []) as any[];
    const sorted = [...items].sort((a, b) => {
      const yA = a.transform ? a.transform[5] : 0;
      const yB = b.transform ? b.transform[5] : 0;
      if (Math.abs(yA - yB) > 4) return yB - yA;
      return (a.transform ? a.transform[4] : 0) - (b.transform ? b.transform[4] : 0);
    });
    let lastY: number | null = null;
    let currentLine: string[] = [];
    sorted.forEach(it => {
      const y = it.transform ? it.transform[5] : 0;
      if (lastY === null || Math.abs(y - lastY) <= 4) {
        currentLine.push(it.str);
      } else {
        if (currentLine.length > 0) fullText += currentLine.join(' ') + '\n';
        currentLine = [it.str];
      }
      lastY = y;
    });
    if (currentLine.length > 0) fullText += currentLine.join(' ') + '\n';
  }
  return fullText;
}

describe('Auditoria e Correção da Inversão Carreta e Bi-Trem — Documentação de Embarque', () => {

  it('TESTE 1 — Teste de Aceitação Oficial: CRViewer (5).pdf com todos os campos e sem inversão', async () => {
    const textoPdf = await extrairTextoPdfReal('tests/fixtures/CRViewer (5).pdf');
    const parsed = parsePdfRecord('CRViewer (5).pdf', textoPdf);

    const comparativo: ComparativoItem[] = [
      { campo: 'Número do Romaneio', valorOriginal: '241ISZ2635720', valorExtraido: parsed.numeroRomaneio || '', resultado: parsed.numeroRomaneio === '241ISZ2635720' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Data Estufagem', valorOriginal: '2026-10-30', valorExtraido: parsed.date, resultado: parsed.date === '2026-10-30' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Depositante', valorOriginal: 'Exportadora Capricornio Coffees S/A', valorExtraido: parsed.depositante || '', resultado: parsed.depositante === 'Exportadora Capricornio Coffees S/A' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Cliente', valorOriginal: 'SUPPLY UNIQUE S A', valorExtraido: parsed.client || '', resultado: parsed.client === 'SUPPLY UNIQUE S A' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Destino', valorOriginal: 'GRECIA', valorExtraido: parsed.destination, resultado: parsed.destination === 'GRECIA' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Transportadora', valorOriginal: 'NOVA SAFRA', valorExtraido: parsed.carrier, resultado: parsed.carrier === 'NOVA SAFRA' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Cavalo', valorOriginal: 'QUO3H96', valorExtraido: parsed.truck, resultado: parsed.truck === 'QUO3H96' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Carreta', valorOriginal: 'DSL0862', valorExtraido: parsed.trailer, resultado: parsed.trailer === 'DSL0862' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Bi-Trem', valorOriginal: 'EYR8471', valorExtraido: parsed.biTrem || '', resultado: parsed.biTrem === 'EYR8471' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Container', valorOriginal: 'MSMU3093390', valorExtraido: parsed.container, resultado: parsed.container === 'MSMU3093390' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'OIC', valorOriginal: '0019', valorExtraido: parsed.oic, resultado: parsed.oic === '0019' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Lacre Definitivo', valorOriginal: 'FJ28675500', valorExtraido: parsed.finalSeal, resultado: parsed.finalSeal === 'FJ28675500' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Pedido de Venda (Contrato)', valorOriginal: '432593550160', valorExtraido: parsed.contract, resultado: parsed.contract === '432593550160' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Navio', valorOriginal: 'MSC CATERINA', valorExtraido: parsed.vessel, resultado: parsed.vessel === 'MSC CATERINA' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Booking', valorOriginal: '241ISZ2635720', valorExtraido: parsed.booking, resultado: parsed.booking === '241ISZ2635720' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Quantidade de Sacas', valorOriginal: '320', valorExtraido: String(parsed.quantity), resultado: parsed.quantity === 320 ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Peso Líquido Café (kg)', valorOriginal: '19200', valorExtraido: String(parsed.netWeight), resultado: parsed.netWeight === 19200 ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Peso Bruto Apurado (kg)', valorOriginal: '19276.8', valorExtraido: String(parsed.grossWeight), resultado: parsed.grossWeight === 19276.8 ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Peso Embalagens (kg)', valorOriginal: '76.8', valorExtraido: String(parsed.packagingWeight), resultado: parsed.packagingWeight === 76.8 ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Média de Peso', valorOriginal: '0', valorExtraido: String(parsed.averageWeight), resultado: parsed.averageWeight === 0 ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Tipo de Embalagem', valorOriginal: 'Polipropileno 60kg', valorExtraido: parsed.tipoEmbalagem || '', resultado: parsed.tipoEmbalagem === 'Polipropileno 60kg' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Motorista', valorOriginal: 'Edmilson Pereira De Souza', valorExtraido: parsed.driver, resultado: parsed.driver === 'Edmilson Pereira De Souza' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'CPF Motorista', valorOriginal: '117.996.146-38', valorExtraido: parsed.driverCpf || '', resultado: parsed.driverCpf === '117.996.146-38' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Documentos / Referência', valorOriginal: '01001380', valorExtraido: parsed.reference, resultado: parsed.reference === '01001380' ? 'CORRETO' : 'INCORRETO' },
      { campo: 'Conferente Armazém', valorOriginal: 'Beatriz Borghi dos Santos', valorExtraido: parsed.checkerName || '', resultado: parsed.checkerName === 'Beatriz Borghi dos Santos' ? 'CORRETO' : 'INCORRETO' }
    ];

    imprimirTabelaComparativa('TESTE 1 — CRViewer (5).pdf', comparativo);

    // Validação estrita de cada campo de transporte
    expect(parsed.truck).toBe('QUO3H96');
    expect(parsed.trailer).toBe('DSL0862');
    expect(parsed.biTrem).toBe('EYR8471');
    expect(parsed.container).toBe('MSMU3093390');
    expect(parsed.oic).toBe('0019');
    expect(parsed.trailer).not.toBe(parsed.biTrem);
    expect(parsed.trailer).not.toBe(parsed.truck);
    expect(parsed.biTrem).not.toBe(parsed.truck);
  });

  it('TESTE 2 — Ordem Alternada no Cabeçalho (Bi-Trem antes de Carreta)', () => {
    const header = "Cavalo      Bi-Trem     Carreta     Container        OIC";
    const data   = "QUO3H96     EYR8471     DSL0862     MSMU 309339-0    0019";
    const result = extractTableVehiclesAndContainer(header, data);

    expect(result.truck).toBe('QUO3H96');
    expect(result.biTrem).toBe('EYR8471');
    expect(result.trailer).toBe('DSL0862');
    expect(result.container).toBe('MSMU3093390');
    expect(result.trailer).not.toBe(result.biTrem);
  });

  it('TESTE 3 — Campo Carreta Vazio (Apenas Cavalo e Bi-Trem)', () => {
    const header = "Cavalo      Carreta     Bi-Trem     Container";
    const data   = "QUO3H96                 EYR8471     MSMU 309339-0";
    const result = extractTableVehiclesAndContainer(header, data);

    expect(result.truck).toBe('QUO3H96');
    expect(result.trailer).toBe(''); // Carreta permanece vazia, NÃO recebe o valor do Bi-Trem
    expect(result.biTrem).toBe('EYR8471');
    expect(result.container).toBe('MSMU3093390');
  });

  it('TESTE 4 — Campo Bi-Trem Vazio (Apenas Cavalo e Carreta)', () => {
    const header = "Cavalo      Carreta     Bi-Trem     Container";
    const data   = "QUO3H96     DSL0862                 MSMU 309339-0";
    const result = extractTableVehiclesAndContainer(header, data);

    expect(result.truck).toBe('QUO3H96');
    expect(result.trailer).toBe('DSL0862');
    expect(result.biTrem).toBeUndefined(); // Bi-Trem permanece indefinido, Carreta não é afetada
    expect(result.container).toBe('MSMU3093390');
  });

  it('TESTE 5 — Campo Cavalo Vazio (Apenas Carreta e Bi-Trem)', () => {
    const header = "Cavalo      Carreta     Bi-Trem     Container";
    const data   = "            DSL0862     EYR8471     MSMU 309339-0";
    const result = extractTableVehiclesAndContainer(header, data);

    expect(result.truck).toBe('');
    expect(result.trailer).toBe('DSL0862');
    expect(result.biTrem).toBe('EYR8471');
  });

  it('TESTE 6 — Formato com Rótulos Textuais (Reboque 1 vs Reboque 2)', () => {
    const textoDoc = `
      ROMANEIO DE CARREGAMENTO
      Unidade Tratora: BRA2E19
      Reboque 1: CAR-1020
      Reboque 2: BIT-9988
      Container: MSCU7845123
    `;
    const result = extractCavaloAndTrailer(textoDoc);

    expect(result.truck).toBe('BRA2E19');
    expect(result.trailer).toBe('CAR1020');
    expect(result.biTrem).toBe('BIT9988');
    expect(result.trailer).not.toBe(result.biTrem);
  });

  it('TESTE 7 — Formato com Rótulos Invertidos (Bi-Trem antes de Carreta)', () => {
    const textoDoc = `
      PLACA DO CAVALO: QUO-3H96
      PLACA DO BI-TREM: EYR-8471
      PLACA DA CARRETA: DSL-0862
    `;
    const result = extractCavaloAndTrailer(textoDoc);

    expect(result.truck).toBe('QUO3H96');
    expect(result.trailer).toBe('DSL0862');
    expect(result.biTrem).toBe('EYR8471');
    expect(result.trailer).not.toBe(result.biTrem);
  });

  it('TESTE 8 — Prevenção de Inversão e Colisão: Carreta e Bi-Trem nunca podem ser iguais', () => {
    const header = "Cavalo Carreta Bi-Trem Container";
    const data   = "QUO3H96 DSL0862 DSL0862 MSMU3093390";
    const result = extractTableVehiclesAndContainer(header, data);

    // Como as placas de Carreta e Bi-Trem seriam duplicadas, Bi-Trem é anulado e marcada conferência
    expect(result.trailer).toBe('DSL0862');
    expect(result.biTrem).toBeUndefined();
    expect(result.precisaConferencia).toBe(true);
  });

  it('TESTE 9 — Agrupamento de Múltiplos PDFs com soma individual e separação estrita de pesos', () => {
    const doc1: PdfExtractedRecord = {
      fileId: 'pdf_01',
      name: 'romaneio_lote1.pdf',
      fileSize: 1024,
      contract: 'CTR-2026-CAPRI-102',
      reference: 'CC-115/26',
      booking: 'MSCU9988221',
      vessel: 'MSC BRANKA',
      destination: 'SANTOS',
      oic: '0019',
      container: 'MSCU7845123',
      temporarySeal: '',
      finalSeal: 'FJ28675500',
      truck: 'QUO3H96',
      trailer: 'DSL0862',
      biTrem: 'EYR8471',
      quantity: 320,
      unit: 'Bags / Sacas',
      netWeight: 19200,
      grossWeight: 19276.8,
      packagingWeight: 76.8,
      carrier: 'NOVA SAFRA',
      driver: 'Edmilson Pereira',
      movementType: 'Exit / Saída',
      date: '2026-10-30',
      location: 'Ourinhos - SP',
      scanned: false,
      statusLeituraPdf: 'sucesso'
    };

    const doc2: PdfExtractedRecord = {
      fileId: 'pdf_02',
      name: 'romaneio_lote2.pdf',
      fileSize: 1024,
      contract: 'CTR-2026-CAPRI-102',
      reference: 'CC-115/26',
      booking: 'MSCU9988221',
      vessel: 'MSC BRANKA',
      destination: 'SANTOS',
      oic: '0019',
      container: 'MSCU7845123',
      temporarySeal: '',
      finalSeal: 'FJ28675500',
      truck: 'QUO3H96',
      trailer: 'DSL0862',
      biTrem: 'EYR8471',
      quantity: 320,
      unit: 'Bags / Sacas',
      netWeight: 19200,
      grossWeight: 19276.8,
      packagingWeight: 76.8,
      carrier: 'NOVA SAFRA',
      driver: 'Edmilson Pereira',
      movementType: 'Exit / Saída',
      date: '2026-10-30',
      location: 'Ourinhos - SP',
      scanned: false,
      statusLeituraPdf: 'sucesso'
    };

    const grupos = groupPdfRecords([doc1, doc2]);
    expect(grupos.length).toBe(1);

    const grupo = grupos[0];
    expect(grupo.files.length).toBe(2);
    expect(grupo.totalQuantity).toBe(640);
    expect(grupo.totalNetWeight).toBe(38400);
    expect(grupo.totalGrossWeight).toBe(38553.6);
    expect(grupo.totalPackagingWeight).toBe(153.6);
    expect(grupo.fields.truck).toBe('QUO3H96');
    expect(grupo.fields.trailer).toBe('DSL0862');
    expect(grupo.fields.biTrem).toBe('EYR8471');
  });

  it('TESTE 10 — Prevenção de duplicidade na adição de múltiplos PDFs', () => {
    const doc1: PdfExtractedRecord = {
      fileId: 'pdf_01',
      name: 'CRViewer (5).pdf',
      fileSize: 95820,
      contract: '432593550160',
      reference: '01001380',
      booking: '241ISZ2635720',
      vessel: 'MSC CATERINA',
      destination: 'GRECIA',
      oic: '0019',
      container: 'MSMU3093390',
      temporarySeal: '',
      finalSeal: 'FJ28675500',
      truck: 'QUO3H96',
      trailer: 'DSL0862',
      biTrem: 'EYR8471',
      quantity: 320,
      unit: 'Bags / Sacas',
      netWeight: 19200,
      grossWeight: 19276.8,
      packagingWeight: 76.8,
      carrier: 'NOVA SAFRA',
      driver: 'Edmilson Pereira De Souza',
      movementType: 'Exit / Saída',
      date: '2026-10-30',
      location: 'Ourinhos - SP',
      scanned: false,
      statusLeituraPdf: 'sucesso'
    };

    const docDuplicado = { ...doc1, fileId: 'pdf_01_dup' };
    const grupos = groupPdfRecords([doc1, docDuplicado]);

    expect(grupos.length).toBe(1);
    expect(grupos[0].files.length).toBe(1);
    expect(grupos[0].totalQuantity).toBe(320);
    expect(grupos[0].totalNetWeight).toBe(19200);
  });

  it('TESTE 11 — Extração de Lacre Definitivo, OIC (quebra de linha) e Carreta sem confundir com Cavalo ou Lacre Provisório', () => {
    const textoPdf = `
      CAPRICORNIO COFFEES S/A
      CHAVE DE ACESSO: 35261012345678000190550010001234561234567890
      CONTRATO: CTR-2026-088
      Ref. OIC
      002/1984/2026
      LACRE PROVISÓRIO: PROV-11122
      LACRE DEFINITIVO: FJ-998877
      CAVALO MECÂNICO: BRA2E19
      PLACA DA CARRETA: ABC-1234
      CONTAINER: MSCU 784512-3
      QTD: 320 SACAS
      PESO LÍQUIDO: 19.200,00 KG
    `;

    const parsed = parsePdfRecord('Embarque_OIC_Lacre_Carreta.pdf', textoPdf);

    expect(parsed.temporarySeal).toBe('PROV-11122');
    expect(parsed.finalSeal).toBe('FJ-998877');
    expect(parsed.oic).toBe('002/1984/2026');
    expect(parsed.truck).toBe('BRA2E19');
    expect(parsed.trailer).toBe('ABC1234');
  });
});

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import pdfjsLib from 'pdfjs-dist/legacy/build/pdf.js';
import {
  parsePdfRecord,
  groupPdfRecords,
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

describe('Auditoria Crítica da Leitura de PDFs — Documentação de Embarque', () => {

  it('TESTE DE ACEITAÇÃO: Extração do arquivo oficial CRViewer (5).pdf com 100% de exatidão', async () => {
    const textoPdf = await extrairTextoPdfReal('test_crviewer_5.pdf');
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

    imprimirTabelaComparativa('TESTE DE ACEITAÇÃO: CRViewer (5).pdf', comparativo);

    // Validações estritas de correspondência
    expect(parsed.numeroRomaneio).toBe('241ISZ2635720');
    expect(parsed.date).toBe('2026-10-30');
    expect(parsed.depositante).toBe('Exportadora Capricornio Coffees S/A');
    expect(parsed.client).toBe('SUPPLY UNIQUE S A');
    expect(parsed.destination).toBe('GRECIA');
    expect(parsed.carrier).toBe('NOVA SAFRA');
    expect(parsed.truck).toBe('QUO3H96');
    expect(parsed.trailer).toBe('DSL0862');
    expect(parsed.biTrem).toBe('EYR8471');
    expect(parsed.container).toBe('MSMU3093390');
    expect(parsed.oic).toBe('0019');
    expect(parsed.finalSeal).toBe('FJ28675500');
    expect(parsed.contract).toBe('432593550160');
    expect(parsed.vessel).toBe('MSC CATERINA');
    expect(parsed.booking).toBe('241ISZ2635720');
    expect(parsed.quantity).toBe(320);
    expect(parsed.netWeight).toBe(19200);
    expect(parsed.grossWeight).toBe(19276.8);
    expect(parsed.packagingWeight).toBe(76.8);
    expect(parsed.averageWeight).toBe(0);
    expect(parsed.tipoEmbalagem).toBe('Polipropileno 60kg');
    expect(parsed.driver).toBe('Edmilson Pereira De Souza');
    expect(parsed.driverCpf).toBe('117.996.146-38');
    expect(parsed.reference).toBe('01001380');
    expect(parsed.checkerName).toBe('Beatriz Borghi dos Santos');
  });

  it('Caso 2: Agrupamento de Múltiplos PDFs com soma individual e separação estrita de pesos', () => {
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
      scanned: false
    };

    const doc2: PdfExtractedRecord = {
      fileId: 'pdf_02',
      name: 'romaneio_lote2.pdf',
      fileSize: 2048,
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
      scanned: false
    };

    const grupos = groupPdfRecords([doc1, doc2]);
    expect(grupos.length).toBe(1);

    const g = grupos[0];
    expect(g.files.length).toBe(2);

    // Soma correta e separada de cada peso
    expect(g.totalQuantity).toBe(640);
    expect(g.totalNetWeight).toBe(38400);
    expect(g.totalGrossWeight).toBe(38553.6);
    expect(g.totalPackagingWeight).toBe(153.6);

    // Detalhe individual dos arquivos preservado
    expect(g.files[0].netWeight).toBe(19200);
    expect(g.files[0].grossWeight).toBe(19276.8);
    expect(g.files[1].netWeight).toBe(19200);
    expect(g.files[1].grossWeight).toBe(19276.8);

    console.log(`✓ Teste de múltiplos PDFs: 2 arquivos somados perfeitamente (Total Sacas: ${g.totalQuantity}, Total Peso Líquido: ${g.totalNetWeight} kg, Total Peso Bruto: ${g.totalGrossWeight} kg)`);
  });

  it('Caso 3: Prevenção de duplicidade na adição de múltiplos PDFs', () => {
    const doc1: PdfExtractedRecord = {
      fileId: 'pdf_01',
      name: 'arquivo_duplicado.pdf',
      fileSize: 1024,
      contract: 'CTR-2026-CAPRI-105',
      reference: 'CC-099/26',
      booking: 'BKG-1234',
      vessel: 'MSC BRANKA',
      destination: 'SANTOS',
      oic: '0019',
      container: 'MSCU7845123',
      temporarySeal: '',
      finalSeal: 'FJ28675500',
      truck: 'QUO3H96',
      trailer: 'DSL0862',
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
      scanned: false
    };

    // Submetendo duas vezes o mesmo arquivo (mesmo nome, tamanho e peso)
    const grupos = groupPdfRecords([doc1, { ...doc1, fileId: 'pdf_01_copia' }]);
    expect(grupos[0].files.length).toBe(1);
    expect(grupos[0].totalQuantity).toBe(320);
    expect(grupos[0].totalNetWeight).toBe(19200);
    console.log(`✓ Prevenção de duplicidade validada com sucesso: arquivo idêntico ignorado.`);
  });
});

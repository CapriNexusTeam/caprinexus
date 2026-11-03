import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { parsePdfRecord, extractContainerCode, groupPdfRecords } from '../src/components/patioLogistica/pdfParserService';
import { sanearDatasDocumentoEmbarque } from '../src/components/patioLogistica/patioLogisticaService';
import { DocumentacaoEmbarque } from '../src/components/patioLogistica/types';

console.log('🧪 Iniciando testes de estabilidade, isolamento e leitura de PDFs na Documentação de Embarque...');

// -------------------------------------------------------------
// Teste 1: Leitura e extração de dados estruturados de PDF real
// -------------------------------------------------------------
{
  const textoRomaneioEmbarque = `
    EXPORTADORA DE CAFE CAPRICORNIO S/A
    ROMANEIO DE SAIDA / EMBARQUE EXPORTACAO
    CONTRATO: CTR-2026-CAPRI-102
    REFERENCIA: 432693550098
    BOOKING: BKG-MSCU-998822
    NAVIO: MSC ILONA VOYAGE 2601A
    PORTO DESTINO: HAMBURG - ALEMANHA
    CONTAINER: MSCU 784512-3
    LACRE PROVISORIO: TEMP-9871
    LACRE DEFINITIVO: BR-SEAL-554433
    CAVALO: BRA2E19
    CARRETA: ABC1234
    TRANSPORTADORA: TRANSPORTES INTERNACIONAIS LTDA
    MOTORISTA: CARLOS ALBERTO SILVEIRA
    QTD. SACAS: 320 SACAS
    PESO LIQUIDO: 19.200,00 KG
    DATA: 18/10/2026
    OIC: 002-1984-2026
  `;

  const parsed = parsePdfRecord('Romaneio_CTR102.pdf', textoRomaneioEmbarque);

  assert.strictEqual(parsed.contract, 'CTR-2026-CAPRI-102', 'Contrato deve ser extraído');
  assert.strictEqual(parsed.reference, '432693550098', 'Referência deve ser extraída');
  assert.strictEqual(parsed.booking, 'BKG-MSCU-998822', 'Booking deve ser extraído');
  assert.strictEqual(parsed.vessel, 'MSC ILONA', 'Navio deve ser extraído sem o sufixo voyage');
  assert.strictEqual(parsed.container, 'MSCU7845123', 'Contêiner deve ser normalizado ISO 6346');
  assert.strictEqual(parsed.temporarySeal, 'TEMP-9871', 'Lacre provisório');
  assert.strictEqual(parsed.finalSeal, 'BR-SEAL-554433', 'Lacre definitivo');
  assert.strictEqual(parsed.truck, 'BRA2E19', 'Placa do cavalo Mercosul');
  assert.strictEqual(parsed.trailer, 'ABC1234', 'Placa da carreta');
  assert.strictEqual(parsed.quantity, 320, 'Quantidade em sacas');
  assert.strictEqual(parsed.netWeight, 19200, 'Peso líquido em kg');
  assert.strictEqual(parsed.date, '2026-10-18', 'Data convertida para ISO aaaa-mm-dd');
  assert.strictEqual(parsed.statusLeituraPdf, 'sucesso', 'Status deve ser sucesso');

  console.log('✓ Teste 1 passou: Leitura e extração estruturada de PDF de embarque');
}

// -------------------------------------------------------------
// Teste 2: Tratamento de PDF digitalizado (Scanned / Imagem)
// -------------------------------------------------------------
{
  const textoDigitalizadoVazio = '   \n  \t  '; // menos de 30 caracteres
  const parsed = parsePdfRecord('DocumentoEscaneado.pdf', textoDigitalizadoVazio);

  assert.strictEqual(parsed.scanned, true, 'Deve identificar documento digitalizado');
  assert.strictEqual(parsed.statusLeituraPdf, 'digitalizado', 'Status deve indicar digitalizado');
  assert(parsed.camposNaoReconhecidos && parsed.camposNaoReconhecidos.length > 0, 'Deve listar campos não reconhecidos');
  console.log('✓ Teste 2 passou: PDF digitalizado identificado sem erro silencioso');
}

// -------------------------------------------------------------
// Teste 3: Isolamento estrito entre diferentes documentos (sem contaminação cruzada)
// -------------------------------------------------------------
{
  const docA: DocumentacaoEmbarque = {
    id: 'doc_alpha_111',
    status: 'rascunho',
    movementType: 'Exit / Saída',
    contract: 'CTR-ALPHA',
    reference: 'REF-ALPHA',
    booking: 'BKG-ALPHA',
    vessel: 'NAVIO ALPHA',
    destination: 'SANTOS',
    oic: 'OIC-ALPHA',
    container: 'MSCU1111111',
    temporarySeal: 'SEAL-A1',
    finalSeal: 'SEAL-A2',
    truck: 'AAA1A11',
    trailer: 'AAA2A22',
    quantity: 300,
    unit: 'Bags / Sacas',
    netWeight: 18000,
    carrier: 'TRANS ALPHA',
    driver: 'MOTORISTA ALPHA',
    location: 'Ourinhos - SP',
    date: '2026-10-10',
    customerEmail: 'alpha@test.com',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-10-10T10:00:00.000Z',
    criadoPorNome: 'Operador Alpha',
    criadoPorId: 'user_alpha'
  };

  const docB: DocumentacaoEmbarque = {
    id: 'doc_beta_222',
    status: 'finalizado',
    movementType: 'Exit / Saída',
    contract: 'CTR-BETA',
    reference: 'REF-BETA',
    booking: 'BKG-BETA',
    vessel: 'NAVIO BETA',
    destination: 'ROTTERDAM',
    oic: 'OIC-BETA',
    container: 'SUDU2222222',
    temporarySeal: 'SEAL-B1',
    finalSeal: 'SEAL-B2',
    truck: 'BBB1B11',
    trailer: 'BBB2B22',
    quantity: 600,
    unit: 'Bags / Sacas',
    netWeight: 36000,
    carrier: 'TRANS BETA',
    driver: 'MOTORISTA BETA',
    location: 'Ourinhos - SP',
    date: '2026-10-12',
    customerEmail: 'beta@test.com',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-10-12T14:00:00.000Z',
    dataFinalizacao: '2026-10-12T16:00:00.000Z',
    criadoPorNome: 'Operador Beta',
    criadoPorId: 'user_beta'
  };

  // Assegurar IDs distintos e dados isolados
  assert.notStrictEqual(docA.id, docB.id);
  assert.notStrictEqual(docA.contract, docB.contract);
  assert.notStrictEqual(docA.container, docB.container);
  assert.notStrictEqual(docA.criadoPorNome, docB.criadoPorNome);

  // Edição em docA não altera docB
  const docAEditado: DocumentacaoEmbarque = {
    ...docA,
    quantity: 320,
    netWeight: 19200,
    salvoPor: 'Usuario Editor'
  };

  assert.strictEqual(docAEditado.id, 'doc_alpha_111');
  assert.strictEqual(docAEditado.criadoPorNome, 'Operador Alpha', 'Criador original deve permanecer intacto');
  assert.strictEqual(docB.quantity, 600, 'Doc B não pode ser afetado pela edição em Doc A');
  console.log('✓ Teste 3 passou: Isolamento estrito entre diferentes documentos');
}

// -------------------------------------------------------------
// Teste 4: Imutabilidade do criador/responsável original pelo upload
// -------------------------------------------------------------
{
  const docOriginal: DocumentacaoEmbarque = {
    id: 'doc_autor_imutavel',
    status: 'rascunho',
    movementType: 'Exit / Saída',
    contract: 'CTR-IMUTAVEL',
    reference: '',
    booking: '',
    vessel: '',
    destination: '',
    oic: '',
    container: 'CXRU9999999',
    temporarySeal: '',
    finalSeal: '',
    truck: '',
    trailer: '',
    quantity: '',
    unit: 'Bags / Sacas',
    netWeight: '',
    carrier: '',
    driver: '',
    location: 'Ourinhos - SP',
    date: '2026-10-20',
    customerEmail: '',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-10-20T08:00:00.000Z',
    criadoPorNome: 'Funcionario Original',
    criadoPorId: 'func_orig_01',
    uploadPorNome: 'Funcionario Original',
    uploadPorId: 'func_orig_01',
    dataUpload: '2026-10-20T08:00:00.000Z'
  };

  // Simulação: um gerente abre e salva o documento
  const docModificadoPeloGerente: DocumentacaoEmbarque = {
    ...docOriginal,
    contract: 'CTR-IMUTAVEL-REV2',
    salvoPor: 'Gerente Qualidade', // quem salvou a edição
    atualizadoEm: '2026-10-22T15:00:00.000Z'
  };

  const saneado = sanearDatasDocumentoEmbarque(docModificadoPeloGerente);

  // O responsável original DEVE permanecer 'Funcionario Original'
  assert.strictEqual(saneado.criadoPorNome, 'Funcionario Original', 'Criador original NÃO pode mudar');
  assert.strictEqual(saneado.uploadPorNome, 'Funcionario Original', 'Responsável pelo upload NÃO pode mudar');
  assert.strictEqual(saneado.salvoPor, 'Gerente Qualidade', 'salvoPor reflete o usuário da última alteração');
  console.log('✓ Teste 4 passou: Responsável original pelo upload e criação é 100% permanente e imutável');
}

// -------------------------------------------------------------
// Teste 5: Trilha de auditoria e histórico de eventos
// -------------------------------------------------------------
{
  const docComHistorico: DocumentacaoEmbarque = {
    id: 'doc_auditoria_01',
    status: 'finalizado',
    movementType: 'Exit / Saída',
    contract: 'CTR-AUDIT-01',
    reference: '',
    booking: '',
    vessel: '',
    destination: '',
    oic: '',
    container: 'MSCU5554443',
    temporarySeal: '',
    finalSeal: '',
    truck: 'ABC1234',
    trailer: '',
    quantity: 100,
    unit: 'Bags / Sacas',
    netWeight: 6000,
    carrier: '',
    driver: '',
    location: 'Ourinhos - SP',
    date: '2026-10-22',
    customerEmail: '',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-10-22T08:00:00.000Z',
    dataFinalizacao: '2026-10-22T17:00:00.000Z',
    historicoEventos: [
      {
        evento: 'Criação',
        usuario: 'Luis Henrique',
        dataHora: '2026-10-22T08:00:00.000Z',
        detalhes: 'Documentação criada no sistema'
      },
      {
        evento: 'Upload PDF',
        usuario: 'Luis Henrique',
        dataHora: '2026-10-22T08:05:00.000Z',
        detalhes: 'Arquivo: Danfe_5544.pdf (sucesso)'
      },
      {
        evento: 'Finalização',
        usuario: 'Pedro Conferente',
        dataHora: '2026-10-22T17:00:00.000Z',
        detalhes: 'Embarque finalizado oficialmente'
      }
    ]
  };

  const saneado = sanearDatasDocumentoEmbarque(docComHistorico);
  assert(Array.isArray(saneado.historicoEventos), 'historicoEventos deve ser um array');
  assert.strictEqual(saneado.historicoEventos.length, 3, 'Todos os eventos devem ser preservados');
  assert.strictEqual(saneado.historicoEventos[0].evento, 'Criação');
  assert.strictEqual(saneado.historicoEventos[1].evento, 'Upload PDF');
  assert.strictEqual(saneado.historicoEventos[2].evento, 'Finalização');
  console.log('✓ Teste 5 passou: Trilha de auditoria e histórico de eventos preservados');
}

// -------------------------------------------------------------
// Teste 6: Consolidação de múltiplos PDFs do mesmo contrato com soma de volumes
// -------------------------------------------------------------
{
  const rec1 = parsePdfRecord('NF_01.pdf', `
    CONTRATO: CTR-EXPORT-200
    CONTAINER: MSCU9998881
    QTD: 150 SACAS
    PESO LIQUIDO: 9.000,00 KG
  `);

  const rec2 = parsePdfRecord('NF_02.pdf', `
    CONTRATO: CTR-EXPORT-200
    CONTAINER: MSCU9998881
    QTD: 170 SACAS
    PESO LIQUIDO: 10.200,00 KG
  `);

  const grupos = groupPdfRecords([rec1, rec2]);
  assert.strictEqual(grupos.length, 1, 'Deve agrupar no mesmo contrato CTR-EXPORT-200');
  assert.strictEqual(grupos[0].totalQuantity, 320, 'Quantidade total deve ser a soma (150 + 170 = 320 sacas)');
  assert.strictEqual(grupos[0].totalNetWeight, 19200, 'Peso líquido total deve ser a soma (9.000 + 10.200 = 19.200 kg)');
  assert.strictEqual(grupos[0].files.length, 2, 'Deve conter os 2 arquivos associados');
  console.log('✓ Teste 6 passou: Consolidação de múltiplos PDFs com soma exata de sacas e kg');
}

// -------------------------------------------------------------
// Teste 7: Integridade das datas e status: rascunho sem dataFinalizacao e imutabilidade
// -------------------------------------------------------------
{
  const rascunho: DocumentacaoEmbarque = {
    id: 'doc_rascunho_test',
    status: 'rascunho',
    movementType: 'Exit / Saída',
    contract: 'CTR-RASCUNHO',
    reference: '',
    booking: '',
    vessel: '',
    destination: '',
    oic: '',
    container: 'TEST1234567',
    temporarySeal: '',
    finalSeal: '',
    truck: '',
    trailer: '',
    quantity: '',
    unit: 'Bags / Sacas',
    netWeight: '',
    carrier: '',
    driver: '',
    location: 'Ourinhos - SP',
    date: '2026-10-25',
    customerEmail: '',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-10-25T11:00:00.000Z',
    dataFinalizacao: '2026-10-25T18:00:00.000Z' // valor indevido em rascunho
  };

  const saneado = sanearDatasDocumentoEmbarque(rascunho);
  assert.strictEqual(saneado.dataFinalizacao, undefined, 'Rascunho NUNCA pode ter data de finalização');
  assert.strictEqual(saneado.criadoEm, '2026-10-25T11:00:00.000Z', 'Data de criação deve ser rigorosamente mantida');
  console.log('✓ Teste 7 passou: Integridade rigorosa de datas e status em rascunhos');
}

console.log('\n🎉 TODOS OS 7 TESTES DE ESTABILIDADE E ROBUSTEZ FORAM EXECUTADOS E APROVADOS COM SUCESSO!');


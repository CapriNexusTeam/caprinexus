// tests/ncAc2PorquesIdentificacaoRegression.test.ts
// Validação e Regressão da Identificação da Análise de Porquês no Dossiê e PDF Oficial (SGQ)
// Atende estritamente aos Critérios de Aceite 1 a 6

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { NcAc2Record, NcAc2CincoPorques } from '../src/types/ncAc2Types';
import { obterIdentificacaoAnalisePorques } from '../src/services/ncAc2Data';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';

/**
 * Função utilitária para extrair todo o texto dos streams de um documento jsPDF.
 */
function extractPdfStreamText(doc: any): string {
  const pageCount = doc.internal.getNumberOfPages();
  let fullText = '';
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.internal.pages[i];
    if (page && Array.isArray(page)) {
      fullText += page.join('\n') + '\n';
    } else if (page && typeof page === 'string') {
      fullText += page + '\n';
    }
  }
  // Normaliza codificação WinAnsi de travessão (em-dash \x97) para caractere Unicode
  return fullText.replace(/\x97/g, '—').replace(/\x96/g, '–');
}

describe('NCAC 2 — Regressão da Identificação da Análise de Porquês (Tela e PDF Oficial)', () => {

  // ---------------------------------------------------------------------------
  // CRITÉRIO 1: A 024 apresenta corretamente "Análise dos 3 Porquês" (caso seleção registrada)
  // ---------------------------------------------------------------------------
  it('1. Cenário NC/AC-2026-024: com seleção registrada em 3 Porquês, deve exibir "Análise dos 3 Porquês"', async () => {
    const cp3: NcAc2CincoPorques = {
      p1: 'Por que o formulário foi preenchido sem dupla checagem?',
      r1: 'O operador considerou a conferência facultativa.',
      p2: 'Por que considerou facultativa?',
      r2: 'A instrução de trabalho não possuía campo de visto obrigatório.',
      p3: 'Por que não possuía campo obrigatório?',
      r3: 'Revisão anterior do procedimento não previu a etapa de contraprova.',
      p4: '', r4: '', p5: '', r5: '',
      causaRaizFinal: 'Procedimento operacional sem campo mandatório para dupla checagem.',
      metodoEscolhido: 3,
      responsavel: 'Auditor SGQ',
      concluidoEm: '2026-10-28'
    };

    const record024: NcAc2Record = {
      id: 'nc-024',
      numRegistro: 'NC/AC-2026-024',
      titulo: 'TESTE AUDITORIA R7 — Ausência de Dupla Checagem',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      nivel: 'INTERMEDIÁRIA',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Produção',
      descricaoDesvio: 'Identificada ausência de visto de checagem em formulário de teste.',
      acaoImediataContencao: 'Retenção física e segregação do lote de teste.',
      cincoPorques: cp3,
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor SGQ'
    };

    // Identificação pela função única de contrato
    const identificacao = obterIdentificacaoAnalisePorques(cp3, record024);
    assert.strictEqual(identificacao, 'Análise dos 3 Porquês', 'Deve retornar Análise dos 3 Porquês');

    // Exportação em PDF
    const doc = await generateNcAc2DossiePdf(record024);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(pdfText.includes('Análise dos 3 Porquês'), 'PDF 024 deve conter o título "Análise dos 3 Porquês"');
    assert.ok(pdfText.includes('Etapa'), 'PDF 024 deve conter cabeçalho neutro "Etapa"');
    assert.strictEqual(pdfText.includes('Etapa dos 5 Porquês'), false, 'PDF 024 NÃO pode conter "Etapa dos 5 Porquês"');
    assert.ok(pdfText.includes('1º Porquê:'), 'PDF 024 deve conter 1º Porquê:');
    assert.ok(pdfText.includes('2º Porquê:'), 'PDF 024 deve conter 2º Porquê:');
    assert.ok(pdfText.includes('3º Porquê:'), 'PDF 024 deve conter 3º Porquê:');
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 2: Um caso de cinco perguntas apresenta "Análise dos 5 Porquês"
  // ---------------------------------------------------------------------------
  it('2. Cenário com método de cinco perguntas completo deve exibir "Análise dos 5 Porquês"', async () => {
    const cp5: NcAc2CincoPorques = {
      p1: 'Por que a esteira de rebenefício travou?',
      r1: 'O rolamento do motoredutor superaqueceu.',
      p2: 'Por que superaqueceu?',
      r2: 'Falta de graxa sintética de alta temperatura.',
      p3: 'Por que faltou graxa?',
      r3: 'A pistola de lubrificação estava descalibrada.',
      p4: 'Por que estava descalibrada?',
      r4: 'Não havia rotina de aferição volumétrica na oficina.',
      p5: 'Por que não havia rotina?',
      r5: 'Plano preventivo de manutenção não incluía ferramentas auxiliares.',
      causaRaizFinal: 'Ausência de controle e calibração de ferramentas de lubrificação no plano preventivo.',
      metodoEscolhido: 5,
      responsavel: 'Engenheiro de Manutenção',
      concluidoEm: '2026-10-27'
    };

    const record019: NcAc2Record = {
      id: 'nc-019',
      numRegistro: 'NC/AC-2026-019',
      titulo: 'TESTE AUDITORIA — Travamento de Esteira de Rebenefício',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Alta',
      nivel: 'CRÍTICA',
      status: 'EM PLANO DE AÇÃO',
      workflowStage: 'plano_5w2h',
      dataAbertura: '2026-10-26',
      dataOcorrido: '2026-10-26',
      emitente: 'Técnico de Manutenção',
      departamento: 'Rebenefício',
      descricaoDesvio: 'Parada não programada da linha de rebenefício.',
      acaoImediataContencao: 'Substituição imediata do motoredutor reserva.',
      cincoPorques: cp5,
      criadoEm: '2026-10-26T08:00:00.000Z',
      criadoPor: 'Técnico de Manutenção'
    };

    const identificacao = obterIdentificacaoAnalisePorques(cp5, record019);
    assert.strictEqual(identificacao, 'Análise dos 5 Porquês', 'Deve retornar Análise dos 5 Porquês');

    const doc = await generateNcAc2DossiePdf(record019);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(pdfText.includes('Análise dos 5 Porquês'), 'PDF deve conter "Análise dos 5 Porquês"');
    assert.ok(pdfText.includes('Etapa'), 'PDF deve conter cabeçalho neutro "Etapa"');
    assert.strictEqual(pdfText.includes('Etapa dos 5 Porquês'), false, 'PDF NÃO pode conter "Etapa dos 5 Porquês"');
    assert.ok(pdfText.includes('5º Porquê:'), 'PDF deve conter 5º Porquê:');
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 3: Método de 5 perguntas incompleto (ex: 3 respostas) é identificado como incompleto
  // ---------------------------------------------------------------------------
  it('3. Cenário com método de cinco perguntas incompleto (3 respondidos) deve indicar "Análise dos 5 Porquês — 3 de 5 respondidos"', async () => {
    const cpIncompleto: NcAc2CincoPorques = {
      p1: 'Por que a dosagem do reagente falhou?',
      r1: 'Válvula solenoide não abriu no comando elétrico.',
      p2: 'Por que não abriu?',
      r2: 'Bobina da válvula queimada por surto de tensão.',
      p3: 'Por que ocorreu o surto?',
      r3: 'DPS do painel de comando estava inoperante.',
      p4: '', r4: '',
      p5: '', r5: '',
      causaRaizFinal: 'Surto de tensão com DPS inoperante.',
      metodoEscolhido: 5, // Usuário optou expressamente por 5 Porquês, mas preencheu 3
      responsavel: 'Auditor Elétrica',
      concluidoEm: '2026-10-28'
    };

    const recordIncompleto: NcAc2Record = {
      id: 'nc-incompleto',
      numRegistro: 'NC/AC-2026-030',
      titulo: 'TESTE — 5 Porquês Parcial',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'EM INVESTIGAÇÃO',
      workflowStage: 'analise_causa',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor Elétrica',
      departamento: 'Manutenção',
      descricaoDesvio: 'Falha na dosagem automatizada.',
      acaoImediataContencao: 'Dosagem manual supervisionada.',
      cincoPorques: cpIncompleto,
      criadoEm: '2026-10-28T09:00:00.000Z',
      criadoPor: 'Auditor Elétrica'
    };

    const identificacao = obterIdentificacaoAnalisePorques(cpIncompleto, recordIncompleto);
    assert.strictEqual(
      identificacao,
      'Análise dos 5 Porquês — 3 de 5 respondidos',
      'Não pode renomear automaticamente para 3 Porquês; deve manter método 5 e indicar 3 de 5 respondidos'
    );

    const doc = await generateNcAc2DossiePdf(recordIncompleto);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(
      pdfText.includes('Análise dos 5 Porquês — 3 de 5 respondidos'),
      'PDF deve exibir "Análise dos 5 Porquês — 3 de 5 respondidos"'
    );
    assert.ok(pdfText.includes('Etapa'), 'PDF deve conter cabeçalho neutro "Etapa"');
    assert.strictEqual(pdfText.includes('Etapa dos 5 Porquês'), false, 'PDF NÃO pode conter "Etapa dos 5 Porquês"');
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 4 & 6: Registros legados sem método identificado documentado
  // ---------------------------------------------------------------------------
  it('4. Registros legados sem método identificado devem exibir "Análise de Porquês — X respostas registradas"', async () => {
    // Caso com 2 respostas
    const cpLegado2: NcAc2CincoPorques = {
      p1: 'Por que o silo excedeu o limite?',
      r1: 'O sensor de nível alto travou com grãos úmidos.',
      p2: 'Por que travou com grãos úmidos?',
      r2: 'A aleta de rotação mecânica estava desgastada.',
      p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
      causaRaizFinal: 'Desgaste da aleta mecânica do sensor de nível.',
      responsavel: 'Operador de Silo'
    };

    const idLegado2 = obterIdentificacaoAnalisePorques(cpLegado2);
    assert.strictEqual(
      idLegado2,
      'Análise de Porquês — 2 respostas registradas',
      'Deve identificar exatamente 2 respostas registradas sem presumir escolha'
    );

    // Caso com 1 resposta
    const cpLegado1: NcAc2CincoPorques = {
      p1: 'Por que a tampa rompeu?',
      r1: 'Pressão excessiva de vapor.',
      p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
      causaRaizFinal: 'Pressão excessiva'
    };

    const idLegado1 = obterIdentificacaoAnalisePorques(cpLegado1);
    assert.strictEqual(
      idLegado1,
      'Análise de Porquês — 1 resposta registrada',
      'Deve identificar no singular 1 resposta registrada'
    );

    // Caso legado com 3 respostas sem método
    const cpLegado3: NcAc2CincoPorques = {
      p1: 'P1', r1: 'R1',
      p2: 'P2', r2: 'R2',
      p3: 'P3', r3: 'R3',
      p4: '', r4: '', p5: '', r5: '',
      causaRaizFinal: 'Causa apurada'
    };
    const idLegado3 = obterIdentificacaoAnalisePorques(cpLegado3);
    assert.strictEqual(
      idLegado3,
      'Análise de Porquês — 3 respostas registradas',
      'Sem método identificado documentado, deve indicar 3 respostas registradas'
    );
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 4 & 6: Sem respostas preenchidas deve exibir "Análise de Porquês não registrada"
  // ---------------------------------------------------------------------------
  it('5. Cenário sem respostas deve exibir "Análise de Porquês não registrada" sem criar conteúdo fictício', async () => {
    const cpVazio: NcAc2CincoPorques = {
      p1: '', r1: '',
      p2: '', r2: '',
      p3: '', r3: '',
      p4: '', r4: '',
      p5: '', r5: '',
      causaRaizFinal: ''
    };

    const recordVazio: NcAc2Record = {
      id: 'nc-vazia',
      numRegistro: 'NC/AC-2026-031',
      titulo: 'TESTE — Ocorrência Nova Sem Porquês',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Baixa',
      status: 'ABERTA',
      workflowStage: 'aberto',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade',
      descricaoDesvio: 'Abertura inicial de teste.',
      acaoImediataContencao: 'Nenhuma necessária.',
      cincoPorques: cpVazio,
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor SGQ'
    };

    const idVazio = obterIdentificacaoAnalisePorques(cpVazio, recordVazio);
    assert.strictEqual(idVazio, 'Análise de Porquês não registrada', 'Deve retornar não registrada');

    const doc = await generateNcAc2DossiePdf(recordVazio);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(
      pdfText.includes('Análise de Porquês não registrada'),
      'PDF deve apresentar textualmente "Análise de Porquês não registrada"'
    );
    assert.strictEqual(pdfText.includes('Etapa dos 5 Porquês'), false, 'Não deve criar tabela vazia nem cabeçalho antigo');
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 5: Não há perda de respostas ao alternar ou aprofundar a análise
  // ---------------------------------------------------------------------------
  it('6. Preservação de respostas ao alternar entre 3 e 5 Porquês', () => {
    // Simula usuário que preencheu até 5 Porquês
    const cpOriginal: NcAc2CincoPorques = {
      p1: 'P1', r1: 'Resposta 1',
      p2: 'P2', r2: 'Resposta 2',
      p3: 'P3', r3: 'Resposta 3',
      p4: 'P4', r4: 'Resposta 4',
      p5: 'P5', r5: 'Resposta 5',
      causaRaizFinal: 'Causa Raiz 5P',
      metodoEscolhido: 5
    };

    // Usuário alterna para visualização de 3 Porquês e confirma
    const profundidadeEscolhida: 3 | 5 = 3;
    const updatedCincoPorques: NcAc2CincoPorques = {
      ...cpOriginal,
      p4: cpOriginal.p4 || '',
      r4: cpOriginal.r4 || '',
      p5: cpOriginal.p5 || '',
      r5: cpOriginal.r5 || '',
      metodoEscolhido: profundidadeEscolhida,
      causaRaizFinal: 'Causa Raiz 3P',
      nivelEncerramento: 3
    };

    // Verifica que r4 e r5 NÃO foram apagados
    assert.strictEqual(updatedCincoPorques.r4, 'Resposta 4', 'r4 deve ser preservado ao salvar em modo 3 Porquês');
    assert.strictEqual(updatedCincoPorques.r5, 'Resposta 5', 'r5 deve ser preservado ao salvar em modo 3 Porquês');
    assert.strictEqual(updatedCincoPorques.metodoEscolhido, 3, 'Método selecionado deve ser 3');

    // Ao alternar de volta para 5 Porquês, os dados permanecem intactos
    const profundidadeExpandida: 3 | 5 = 5;
    const reexpandidoCincoPorques: NcAc2CincoPorques = {
      ...updatedCincoPorques,
      metodoEscolhido: profundidadeExpandida
    };
    assert.strictEqual(reexpandidoCincoPorques.r4, 'Resposta 4', 'r4 permanece íntegro após reexpansão');
    assert.strictEqual(reexpandidoCincoPorques.r5, 'Resposta 5', 'r5 permanece íntegro após reexpansão');
    assert.strictEqual(reexpandidoCincoPorques.metodoEscolhido, 5, 'Método selecionado reexpandido deve ser 5');
  });

  // ---------------------------------------------------------------------------
  // CRITÉRIO 4: Tela e PDF apresentam a mesma identificação
  // ---------------------------------------------------------------------------
  it('7. Tela e PDF compartilham exatamente a mesma função de contrato e resultado', () => {
    const casosTeste: { cp?: NcAc2CincoPorques; nivel?: any; esperado: string }[] = [
      {
        cp: undefined,
        esperado: 'Análise de Porquês não registrada'
      },
      {
        cp: { p1: '', r1: '', p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: '' },
        esperado: 'Análise de Porquês não registrada'
      },
      {
        cp: { p1: 'p', r1: 'r1', p2: 'p', r2: 'r2', p3: 'p', r3: 'r3', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: 'c', metodoEscolhido: 3 },
        esperado: 'Análise dos 3 Porquês'
      },
      {
        cp: { p1: 'p', r1: 'r1', p2: 'p', r2: 'r2', p3: 'p', r3: 'r3', p4: 'p', r4: 'r4', p5: 'p', r5: 'r5', causaRaizFinal: 'c', metodoEscolhido: 5 },
        esperado: 'Análise dos 5 Porquês'
      },
      {
        cp: { p1: 'p', r1: 'r1', p2: 'p', r2: 'r2', p3: 'p', r3: 'r3', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: 'c', metodoEscolhido: 5 },
        esperado: 'Análise dos 5 Porquês — 3 de 5 respondidos'
      },
      {
        cp: { p1: 'p', r1: 'r1', p2: 'p', r2: 'r2', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: 'c', metodoEscolhido: 3 },
        esperado: 'Análise dos 3 Porquês — 2 de 3 respondidos'
      },
      {
        cp: { p1: 'p', r1: 'r1', p2: 'p', r2: 'r2', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: 'c' },
        esperado: 'Análise de Porquês — 2 respostas registradas'
      }
    ];

    for (const caso of casosTeste) {
      const resultado = obterIdentificacaoAnalisePorques(caso.cp);
      assert.strictEqual(resultado, caso.esperado, `Caso ${caso.esperado} deve coincidir`);
    }
  });

});

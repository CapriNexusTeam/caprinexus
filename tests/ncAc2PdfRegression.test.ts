import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import { NcAc2Record } from '../src/types/ncAc2Types';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';
import { calcularProximaEntrega } from '../src/services/ncAc2Data';

/**
 * Utilitário para extrair todo o texto dos comandos de fluxo do PDF gerado pelo jsPDF/autoTable.
 * Elimina quebras de comandos de desenho (Tj, T*) para garantir asserções de conteúdo sem falsos negativos de layout.
 */
function extractPdfStreamText(doc: any): string {
  const totalPages = doc.internal.pages.length - 1;
  let text = '';
  for (let i = 1; i <= totalPages; i++) {
    const pageLines: string[] = doc.internal.pages[i] || [];
    for (const line of pageLines) {
      // Reconhece strings PDF considerando parênteses escapados dentro de texto: \( e \)
      const matches = line.match(/\((?:\\.|[^()\\])*\)/g);
      if (matches) {
        text += matches.map(m => m.slice(1, -1).replace(/\\([()\\])/g, '$1')).join(' ') + ' ';
      }
    }
    text += '\n';
  }
  return text;
}

describe('NCAC 2 — Regressão de Fidelidade do PDF Oficial, Diagramação e Contratos de Dados', () => {

  after(async () => {
    try {
      const { db } = await import('../src/services/firebaseConfig');
      if (db && typeof (db as any).terminate === 'function') {
        await (db as any).terminate();
      }
    } catch (_) {}
  });

  it('1. Cenário NC/AC-2026-024: Hipótese 6M confirmada com evidência deve ser exportada com fidelidade', async () => {
    const evidencia6M = 'TESTE AUDITORIA R7: inspeção simulada do formulário fictício identificou ausência da dupla checagem, conforme roteiro de treinamento.';
    const parecerEficacia = 'TESTE AUDITORIA R7: três formulários fictícios conferidos após a alteração, todos com dupla checagem. Resultado exclusivamente simulado.';
    const evidenciaEficacia = 'TESTE R7: checklist fictício com três formulários aprovados no treinamento.';

    const record024: NcAc2Record = {
      id: 'nc-024',
      numRegistro: 'NC/AC-2026-024',
      titulo: 'TESTE AUDITORIA R7 — Ocorrência com Hipótese Confirmada e Eficácia Real',
      tipo: 'NC',
      origem: 'Auditoria',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      setorEmitente: 'Qualidade e SGQ',
      setorDestino: 'Produção',
      departamento: 'Produção',
      descricaoDesvio: 'Identificada ausência de dupla checagem em formulário de teste.',
      acaoImediataContencao: 'Retenção imediata do lote de teste e segregação física.',
      ishikawa: {
        metodo: [evidencia6M],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Falta de procedimento operacional padrão com dupla checagem no preenchimento.',
        causasConfirmadas: [
          {
            id: 'cc-024-1',
            categoria: 'Método',
            descricaoCausa: evidencia6M,
            evidenciaComprobatoria: evidencia6M,
            confirmadaPor: 'Auditor SGQ',
            confirmadaEm: '2026-10-28'
          }
        ]
      },
      planos5W2H: [
        {
          id: 'p-1',
          what: 'Revisar formulário de registro com campo obrigatório de dupla checagem',
          why: 'Garantir conformidade e evitar erros operacionais',
          where: 'Setor de Produção',
          who: 'Líder de Produção',
          whenDeadline: '2026-11-05',
          how: 'Inserir carimbo e assinatura de conferência',
          howMuch: 0,
          status: 'Concluído',
          evidenciaConclusao: 'Formulário revisado versão 2 e treinado com a equipe'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe',
        parecer: parecerEficacia,
        evidencias: evidenciaEficacia
      },
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      dataEncerramento: '2026-10-28'
    };

    const doc = await generateNcAc2DossiePdf(record024);
    assert.ok(doc, 'O documento PDF deve ser gerado');

    const fullPdfText = extractPdfStreamText(doc);

    // 1.1 Verificar fidelidade da Causa Confirmada 6M e Evidência
    assert.ok(
      fullPdfText.includes('Causa Confirmada'),
      'O PDF deve apresentar o status "Causa Confirmada" para a hipótese validada'
    );
    assert.ok(
      fullPdfText.includes('inspeção simulada do formulário fictício identificou ausência da dupla checagem'),
      'O PDF deve exportar o texto da hipótese e sua evidência comprobatória'
    );

    // 1.2 Verificar fidelidade do Parecer e Evidência de Eficácia
    assert.ok(
      fullPdfText.includes('três formulários fictícios conferidos após a alteração, todos com dupla checagem'),
      'O PDF deve exportar o parecer de eficácia real registrado na interface'
    );
    assert.ok(
      fullPdfText.includes('checklist fictício com três formulários aprovados no treinamento'),
      'O PDF deve exportar as evidências de eficácia registradas na interface'
    );

    // 1.3 Garantir que os textos genéricos inventados foram eliminados
    assert.strictEqual(
      fullPdfText.includes('Avaliação registrada formalmente.'),
      false,
      'O PDF NUNCA deve conter o texto genérico "Avaliação registrada formalmente."'
    );
    assert.strictEqual(
      fullPdfText.includes('Chão de fábrica'),
      false,
      'O PDF NUNCA deve conter "Chão de fábrica" quando não informado'
    );
    assert.strictEqual(
      fullPdfText.includes('Operação regular'),
      false,
      'O PDF NUNCA deve conter "Operação regular" quando não informado'
    );
    assert.strictEqual(
      fullPdfText.includes('Reavaliação dos parâmetros do processo e ausência de reincidência.'),
      false,
      'O PDF NUNCA deve conter critérios genéricos inventados'
    );
    assert.strictEqual(
      fullPdfText.includes('Abrangência Avaliada: Não requerida'),
      false,
      'O PDF NUNCA deve conter "Não requerida" inventado para abrangência'
    );

    // 1.4 Coerência de Estado: Próxima Entrega para ocorrência encerrada
    assert.ok(
      fullPdfText.includes('Ocorrência concluída e encerrada'),
      'Ocorrência encerrada deve indicar que está concluída na Próxima Entrega SGQ'
    );
    assert.strictEqual(
      fullPdfText.includes('Atribuição da condução e investigação'),
      false,
      'Ocorrência encerrada NÃO deve exibir pendência de atribuição no PDF'
    );
  });

  it('2. Cenário com Dispensa Formal de Eficácia: Deve exportar justificativa e responsável da dispensa', async () => {
    const recordDispensa: NcAc2Record = {
      id: 'nc-022',
      numRegistro: 'NC/AC-2026-022',
      titulo: 'TESTE DISPENSA FORMAL EFICACIA',
      tipo: 'NC',
      origem: 'Cliente',
      gravidade: 'Baixa',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-27',
      emitente: 'Operador Logística',
      departamento: 'Almoxarifado',
      descricaoDesvio: 'Etiqueta com legibilidade parcial em saca de amostra.',
      dispensaEficacia: true,
      dispensadoPor: 'Gerente da Qualidade',
      dispensadoEm: '2026-10-27',
      justificativaDispensaEficacia: 'Desvio pontual de baixíssimo impacto sem reincidência nos últimos 12 meses.',
      ishikawa: {
        metodo: [],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Falha de cartucho de impressão térmico desgastado.'
      },
      planos5W2H: [
        {
          id: 'p-1',
          what: 'Substituição do cartucho térmico',
          status: 'Concluído',
          how: 'Troca padrão pelo almoxarifado'
        }
      ],
      criadoEm: '2026-10-27T10:00:00.000Z',
      criadoPor: 'Operador Logística'
    };

    const doc = await generateNcAc2DossiePdf(recordDispensa);
    const fullPdfText = extractPdfStreamText(doc);

    assert.ok(fullPdfText.includes('DISPENSA FORMAL AUTORIZADA'), 'Deve exibir DISPENSA FORMAL AUTORIZADA');
    assert.ok(fullPdfText.includes('Gerente da Qualidade'), 'Deve exibir o responsável pela dispensa');
    assert.ok(fullPdfText.includes('Desvio pontual de baixíssimo impacto'), 'Deve exibir a justificativa técnica');
  });

  it('3. Cenário com Ação 5W2H com Como (How) preenchido e Como vazio: Deve tratar sem inventar conteúdo', async () => {
    const record5W2H: NcAc2Record = {
      id: 'nc-test-5w2h',
      numRegistro: 'NC/AC-2026-099',
      titulo: 'TESTE 5W2H',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Alta',
      status: 'EM EXECUÇÃO',
      dataAbertura: '2026-10-28',
      emitente: 'Auditor',
      departamento: 'Manutenção',
      descricaoDesvio: 'Vazamento hidráulico em prensa.',
      ishikawa: {
        metodo: [],
        maquina: ['Desgaste prematuro de vedação'],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Vedação fora do lote especificado.'
      },
      planos5W2H: [
        {
          id: 'p-1',
          what: 'Substituir retentor hidráulico',
          how: 'Drenar óleo, desmotar flange e aplicar novo retentor homologado',
          status: 'Concluído',
          evidenciaConclusao: 'Ordem de OS-2026 executada com sucesso'
        },
        {
          id: 'p-2',
          what: 'Verificar demais prensas da linha',
          how: '', // Vazio
          status: 'Pendente'
        }
      ],
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor'
    };

    const doc = await generateNcAc2DossiePdf(record5W2H);
    const fullPdfText = extractPdfStreamText(doc);

    assert.ok(fullPdfText.includes('Drenar óleo, desmotar flange e aplicar novo retentor homologado'), 'Deve exportar o How preenchido');
    assert.ok(fullPdfText.includes('Não informado'), 'Deve exibir "Não informado" para campos opcionais vazios');
  });

  it('4. Função calcularProximaEntrega: Deve refletir com fidelidade cada estágio operacional', () => {
    // Encerrada
    assert.strictEqual(
      calcularProximaEntrega({ status: 'ENCERRADA' } as any),
      'Ocorrência concluída e encerrada'
    );

    // Ineficaz
    assert.strictEqual(
      calcularProximaEntrega({ status: 'AGUARDANDO EFICÁCIA', eficacia: { status: 'Ineficaz' } } as any),
      'Revisar investigação e definir novas ações corretivas (Tratamento Ineficaz)'
    );

    // Eficaz
    assert.strictEqual(
      calcularProximaEntrega({ status: 'AGUARDANDO EFICÁCIA', eficacia: { status: 'Eficaz' } } as any),
      'Homologar encerramento formal da ocorrência'
    );
  });

  it('5. Cenário NC/AC-2026-018: FMEA com efeito potencial e Aprovação Formal com parecer na íntegra', async () => {
    const record018: NcAc2Record = {
      id: 'nc-018',
      numRegistro: 'NC/AC-2026-018',
      titulo: 'TESTE AUDITORIA R8 — Ocorrência Crítica com FMEA e Aprovação Formal',
      tipo: 'NC',
      origem: 'Fornecedor',
      gravidade: 'Crítica',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      setorEmitente: 'Qualidade',
      setorDestino: 'Operações',
      departamento: 'Operações',
      descricaoDesvio: 'Falha grave identificada no lote de fornecedor.',
      acaoImediataContencao: 'Bloqueio total de expedição do lote.',
      fmea: [
        {
          id: 'fmea-018-1',
          processo: 'Recepção de Matéria-Prima',
          modoFalha: 'Ausência de laudo analítico no recebimento',
          efeitoPotencial: 'TESTE: liberação simulada sem verificação.',
          causaPotencial: 'Falha no checklist de entrada',
          severidade: 10,
          ocorrencia: 2,
          deteccao: 3,
          rpn: 60,
          acaoRecomendada: 'Implementar trava digital de entrada sem laudo'
        }
      ],
      causaRaizFinal: 'Ausência de bloqueio sistêmico na guarita de recebimento.',
      planos5W2H: [
        {
          id: 'p-018-1',
          what: 'Configurar trava de segurança no módulo de recebimento',
          why: 'Impedir descarga sem upload do laudo',
          where: 'Portaria e Armazém',
          who: 'TI e Qualidade',
          whenDeadline: '2026-11-01',
          how: 'Validação obrigatória de anexo antes da pesagem',
          howMuch: 0,
          status: 'Concluído',
          evidenciaConclusao: 'Trava testada e ativada em produção'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe',
        parecer: 'Ações implementadas com sucesso.',
        evidencias: 'Cinco cargas recebidas com validação de trava funcionando.'
      },
      aprovacao: {
        status: 'Aprovado',
        aprovador: 'wilian',
        dataAprovacao: '2026-10-28',
        parecer: 'TESTE AUDITORIA R8: aprovação exclusivamente fictícia após conferência das ações e eficácia do cenário de treinamento.'
      },
      dataEncerramento: '2026-10-28',
      atualizadoPor: 'Líder SGQ wilian',
      criadoEm: '2026-10-28T09:00:00.000Z',
      criadoPor: 'Auditor SGQ'
    };

    const doc = await generateNcAc2DossiePdf(record018);
    assert.ok(doc, 'O documento PDF da 018 deve ser gerado');

    const fullPdfText = extractPdfStreamText(doc);

    // 5.1 FMEA: Verificar presença da coluna e conteúdo do efeito potencial
    assert.ok(
      fullPdfText.includes('TESTE: liberação simulada sem verificação.'),
      'O PDF da 018 DEVE exportar o efeito potencial da falha na FMEA'
    );
    assert.ok(
      fullPdfText.includes('Efeito Potencial da Falha'),
      'O PDF da 018 DEVE conter o cabeçalho da coluna de efeito na FMEA'
    );
    assert.ok(
      fullPdfText.includes('60'),
      'O PDF da 018 DEVE exportar o NPR 60 na FMEA'
    );
    assert.ok(
      fullPdfText.includes('NPR'),
      'O PDF DEVE utilizar o termo oficial NPR'
    );

    // 5.2 Aprovação Formal: Verificar presença do bloco, status, aprovador e parecer
    assert.ok(
      fullPdfText.includes('Aprovação Formal Liderança / SGQ:'),
      'O PDF da 018 DEVE conter o bloco oficial de Aprovação Formal'
    );
    assert.ok(
      fullPdfText.includes('Aprovado Formalmente'),
      'O PDF da 018 DEVE conter o status "Aprovado Formalmente"'
    );
    assert.ok(
      fullPdfText.includes('wilian'),
      'O PDF da 018 DEVE conter o aprovador "wilian"'
    );
    assert.ok(
      fullPdfText.includes('TESTE AUDITORIA R8: aprovação exclusivamente fictícia após conferência das ações e eficácia do cenário de treinamento.'),
      'O PDF da 018 DEVE conter na íntegra o parecer formal da liderança'
    );

    // 5.3 Encerramento: Verificar diferenciação entre Aprovação e Autoria do Encerramento
    assert.ok(
      fullPdfText.includes('Autoria do Encerramento:'),
      'O PDF da 018 DEVE conter o rótulo "Autoria do Encerramento:"'
    );
    assert.ok(
      fullPdfText.includes('Líder SGQ wilian'),
      'O PDF da 018 DEVE identificar o autor do encerramento'
    );
  });

  it('6. Cenário NC/AC-2026-022: Eliminação de contradições em ocorrência encerrada com dispensa', async () => {
    const record022: NcAc2Record = {
      id: 'nc-022',
      numRegistro: 'NC/AC-2026-022',
      titulo: 'TESTE AUDITORIA R8 — Ocorrência com Tratamento Simplificado e Dispensa',
      tipo: 'NC',
      origem: 'Cliente',
      gravidade: 'Baixa',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-27',
      dataEncerramento: '2026-10-28',
      emitente: 'Operador Almoxarifado',
      departamento: 'Almoxarifado',
      descricaoDesvio: 'Etiqueta com legibilidade parcial em saca de amostra.',
      dispensaInvestigacao: true,
      justificativaDispensaInvestigacao: 'Desvio pontual de baixíssimo impacto sem reincidência nos últimos 12 meses.',
      dispensaEficacia: true,
      justificativaDispensaEficacia: 'Desvio simples de etiquetagem corrigido de imediato.',
      atribuicaoConfirmada: false, // Cenário onde a liderança não precisava confirmar pois foi simplificado
      planos5W2H: [
        {
          id: 'p-022-1',
          what: 'Substituição de fita de impressão',
          status: 'Concluído',
          how: 'Troca simples'
        }
      ],
      criadoEm: '2026-10-27T10:00:00.000Z',
      criadoPor: 'Operador Almoxarifado',
      atualizadoPor: 'wilian'
    };

    const doc = await generateNcAc2DossiePdf(record022);
    const fullPdfText = extractPdfStreamText(doc);

    // 6.1 NÃO DEVE conter textos contraditórios de processo em aberto
    assert.strictEqual(
      fullPdfText.includes('Investigação em andamento.'),
      false,
      'Ocorrência encerrada com dispensa NUNCA deve exibir "Investigação em andamento."'
    );
    assert.strictEqual(
      fullPdfText.includes('Aguardando confirmação da liderança'),
      false,
      'Ocorrência encerrada NUNCA deve exibir "Aguardando confirmação da liderança"'
    );

    // 6.2 DEVE exibir coerência de encerramento e dispensa simplificada
    assert.ok(
      fullPdfText.includes('Tratamento simplificado concluído'),
      'Deve exibir "Tratamento simplificado concluído" no status da atribuição'
    );
    assert.ok(
      fullPdfText.includes('Dispensada formalmente (Tratamento simplificado)'),
      'Deve explicitar a dispensa na causa raiz'
    );
    assert.ok(
      fullPdfText.includes('Ocorrência concluída e encerrada (Sem pendências)'),
      'Deve indicar que a ocorrência está sem pendências'
    );
  });

  it('7. Matriz de Auditoria SGQ: Validação dos 15 cenários de teste (NC-010 a NC-024)', async () => {
    // Matriz cobrindo 4 origens, 4 gravidades, múltiplos status, eficácia e aprovação
    const origens: Array<'Interno' | 'Cliente' | 'Fornecedor' | 'Auditoria'> = ['Interno', 'Cliente', 'Fornecedor', 'Auditoria'];
    const gravidades: Array<'Baixa' | 'Média' | 'Alta' | 'Crítica'> = ['Baixa', 'Média', 'Alta', 'Crítica'];

    for (let i = 10; i <= 24; i++) {
      const numStr = String(i).padStart(3, '0');
      const numRegistro = `NC/AC-2026-${numStr}`;
      const origem = origens[i % 4];
      const gravidade = gravidades[i % 4];
      const isEncerrada = i % 2 === 0;

      const record: NcAc2Record = {
        id: `nc-${numStr}`,
        numRegistro,
        titulo: `TESTE AUDITORIA — Cenário ${numStr} (${origem} / ${gravidade})`,
        tipo: i % 3 === 0 ? 'AC' : 'NC',
        origem,
        gravidade,
        status: isEncerrada ? 'ENCERRADA' : 'EM EXECUÇÃO',
        workflowStage: isEncerrada ? 'encerrada' : 'acao',
        dataAbertura: '2026-10-25',
        dataEncerramento: isEncerrada ? '2026-10-28' : undefined,
        emitente: `Auditor ${numStr}`,
        departamento: 'Qualidade',
        descricaoDesvio: `Desvio de teste auditado para cenário ${numStr}`,
        atribuicaoConfirmada: true,
        planos5W2H: [
          {
            id: `p-${numStr}-1`,
            what: `Ação corretiva do cenário ${numStr}`,
            why: 'Mitigação de risco',
            where: 'Planta Principal',
            who: 'Responsável SGQ',
            whenDeadline: '2026-11-10',
            how: 'Procedimento validado',
            howMuch: 100 * (i - 9),
            status: isEncerrada ? 'Concluído' : 'Em Andamento',
            evidenciaConclusao: isEncerrada ? 'Evidência documentada' : undefined
          }
        ],
        eficacia: isEncerrada ? {
          status: 'Eficaz',
          dataValidacao: '2026-10-28',
          responsavel: 'Auditor Chefe',
          parecer: `Parecer de eficácia auditado cenário ${numStr}`,
          evidencias: `Evidência de eficácia auditada ${numStr}`
        } : undefined,
        aprovacao: (gravidade === 'Alta' || gravidade === 'Crítica' || isEncerrada) ? {
          status: 'Aprovado',
          aprovador: 'wilian',
          dataAprovacao: '2026-10-28',
          parecer: `Aprovação formal do cenário ${numStr}`
        } : undefined,
        criadoEm: '2026-10-25T08:00:00.000Z',
        criadoPor: `Auditor ${numStr}`
      };

      const doc = await generateNcAc2DossiePdf(record);
      assert.ok(doc, `PDF do cenário ${numRegistro} deve ser gerado com sucesso`);

      const text = extractPdfStreamText(doc);
      assert.ok(text.includes(numRegistro), `Deve conter o número de registro ${numRegistro}`);
      assert.ok(text.includes(origem), `Deve conter a origem ${origem}`);
      assert.ok(text.includes(gravidade), `Deve conter a gravidade ${gravidade}`);

      if (isEncerrada) {
        assert.ok(text.includes('Ocorrência concluída e encerrada'), `Cenário ${numRegistro} deve estar encerrado`);
        assert.strictEqual(text.includes('Investigação em andamento.'), false, `Cenário ${numRegistro} não deve dizer investigação em andamento`);
      }
    }
  });
  it('7. Cenário NC/AC-2026-024 com Aditivo pós-encerramento: Motivo e Descrição devem ser exportados integralmente sem fallback', async () => {
    const motivoAditivo = 'TESTE AUDITORIA R13: validar aditivo pós-encerramento sem alterar o registro original fictício.';
    const descricaoAditivo = 'TESTE AUDITORIA R13: observação complementar exclusivamente fictícia para conferir persistência, autoria, data e exportação no PDF. Não altera causa, ação ou eficácia.';

    const record024ComAditivo: NcAc2Record = {
      id: 'nc-024',
      numRegistro: 'NC/AC-2026-024',
      titulo: 'TESTE AUDITORIA R13 — Validação de Aditivo Pós-Encerramento',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-10-28',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade',
      descricaoDesvio: 'Desvio simulado para validação de retificação e aditivo.',
      ishikawa: {
        metodo: ['Método de teste'],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Causa raiz simulada'
      },
      planos5W2H: [
        {
          id: 'p-1',
          what: 'Ação preventiva simulada',
          status: 'Concluído',
          how: 'Execução simulada'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe',
        parecer: 'Eficaz em cenário de treinamento'
      },
      retificacoesPosEncerramento: [
        {
          id: 'ret-024-1',
          dataHora: '2026-10-28T14:30:00.000Z',
          responsavel: 'wilian',
          campoAfetado: 'Observação Complementar de Auditoria',
          motivo: motivoAditivo,
          descricaoAlteracao: descricaoAditivo
        }
      ],
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor SGQ'
    };

    const doc = await generateNcAc2DossiePdf(record024ComAditivo);
    assert.ok(doc, 'PDF com aditivo deve ser gerado');

    const pdfText = extractPdfStreamText(doc);

    // 1. Cabeçalho da seção de aditivos
    assert.ok(
      pdfText.includes('ADITIVOS E RETIFICAÇÕES AUDITADAS PÓS-ENCERRAMENTO'),
      'PDF deve conter o título da seção de aditivos'
    );

    // 2. Metadados do aditivo (autor, campo afetado)
    assert.ok(pdfText.includes('wilian'), 'PDF deve conter o autor do aditivo (wilian)');
    assert.ok(
      pdfText.includes('Observação Complementar de Auditoria'),
      'PDF deve conter a seção / campo afetado'
    );

    // 3. MOTIVO na íntegra (não pode ser omitido)
    assert.ok(
      pdfText.includes(motivoAditivo),
      'PDF deve exportar o Motivo do aditivo integralmente'
    );

    // 4. DESCRIÇÃO DA ALTERAÇÃO na íntegra (não pode ser descartada pelo fallback do motivo)
    assert.ok(
      pdfText.includes(descricaoAditivo),
      'PDF deve exportar a Descrição da Alteração integralmente, sem descarte por fallback'
    );
  });
});

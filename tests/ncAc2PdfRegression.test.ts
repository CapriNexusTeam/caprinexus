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
      const matches = line.match(/\((.*?)\)/g);
      if (matches) {
        text += matches.map(m => m.slice(1, -1)).join(' ') + ' ';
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
});

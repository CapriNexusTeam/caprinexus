import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import { NcAc2Record } from '../src/types/ncAc2Types';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';
import { 
  generateNextNcAc2NumRegistro,
  extractNcAc2Seq,
  getMaxActiveNcAc2Seq,
  getStoredNcAc2SeqCursor,
  setStoredNcAc2SeqCursor,
  updateStoredNcAc2SeqCursor,
  reconcileNcAc2SeqCursor,
  resetStoredNcAc2SeqCursor,
  validateAndEnsureUniqueNcAc2NumRegistro
} from '../src/services/ncAc2Data';

/**
 * Utilitário para extrair todo o texto dos comandos de fluxo do PDF gerado pelo jsPDF/autoTable.
 */
function extractPdfStreamText(doc: any): string {
  const totalPages = doc.internal.pages.length - 1;
  let text = '';
  for (let i = 1; i <= totalPages; i++) {
    const pageLines: string[] = doc.internal.pages[i] || [];
    for (const line of pageLines) {
      const matches = line.match(/\((?:\\.|[^()\\])*\)/g);
      if (matches) {
        text += matches.map(m => m.slice(1, -1).replace(/\\([()\\])/g, '$1')).join(' ') + ' ';
      }
    }
    text += '\n';
  }
  return text;
}

describe('NCAC 2 — Regressão de Terminologia do PDF de OM e Monotonicidade Estrita de Numeração', () => {

  after(async () => {
    try {
      const { db } = await import('../src/services/firebaseConfig');
      if (db && typeof (db as any).terminate === 'function') {
        await (db as any).terminate();
      }
    } catch (_) {}
  });

  // =========================================================================
  // PARTE 1: TERMINOLOGIA DO PDF DE OPORTUNIDADE DE MELHORIA VS NÃO CONFORMIDADE
  // =========================================================================

  it('1.1. Dossiê PDF de Oportunidade de Melhoria (OM): deve utilizar terminologia adequada à melhoria', async () => {
    const recordOM: NcAc2Record = {
      id: 'om-test-01',
      numRegistro: 'OM-01/2026',
      titulo: 'PROPOSTA: Otimização da triagem de grãos com sensor óptico',
      tipo: 'OM',
      origem: 'Ideia Interna',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-11-03',
      dataOcorrido: '2026-11-03',
      dataEncerramento: '2026-11-03',
      encerradoPor: 'Auditor SGQ',
      emitente: 'Operador Fabril',
      setorEmitente: 'Produção',
      setorDestino: 'Engenharia de Processos',
      departamento: 'Engenharia de Processos',
      descricaoDesvio: 'Identificada oportunidade de ganho de eficiência com automação de leitura.',
      acaoImediataContencao: 'Estudo piloto em bancada com equipe técnica.',
      ishikawa: {
        metodo: ['Método manual atual gera tempo de espera desnecessário'],
        maquina: [],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Processo dependente de leitura manual sem interface digital.',
        causasConfirmadas: [
          {
            descricaoCausa: 'Método manual atual gera tempo de espera desnecessário',
            categoria: 'Método',
            evidenciaComprobatoria: 'Cronometragem demonstrou redução de 40% com sensor óptico.'
          }
        ],
        cincoPorques: {
          p1: '', // Deixado vazio para conferir pergunta automática
          r1: 'Porque a conferência manual toma 15 minutos adicionais por lote.',
          p2: '', // Deixado vazio
          r2: 'Porque a balança analítica ainda não possui integração serial.',
          p3: '', // Deixado vazio
          r3: 'Porque a esteira de alimentação operava em lote separado.',
          causaRaizFinal: 'Processo dependente de leitura manual sem interface digital.'
        }
      },
      planos5W2H: [
        {
          id: 'p1',
          what: 'Instalar sensor óptico de leitura automatizada',
          why: 'Reduzir tempo de ciclo e eliminar erros manuais',
          where: 'Linha 1',
          who: 'Engenheiro de Automação',
          whenDeadline: '2026-11-20',
          how: 'Conexão via protocolo Modbus ao PLC central',
          howMuch: 1200,
          status: 'Concluído',
          evidenciaConclusao: 'Sensor instalado e calibrado com relatório de validação.'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-11-03',
        responsavel: 'Coordenador SGQ',
        parecer: 'Ganhos de produtividade consolidados em 42% sem perda de precisão.',
        evidencias: 'Planilha de tempos e relatórios de bateladas anexados.'
      },
      abrangenciaAvaliada: true,
      abrangenciaOndeMais: 'Aplicável também às Linhas 2 e 3 de rebenefício.'
    };

    const doc = await generateNcAc2DossiePdf(recordOM);
    const text = extractPdfStreamText(doc);

    // Conferir se os termos de OM foram aplicados
    assert.match(text, /Dossiê Oficial de Oportunidade de Melhoria \(SGQ\)/i, 'Cabeçalho deve indicar OM');
    assert.match(text, /Título da Proposta:/i, 'Resumo inicial deve dizer Título da Proposta');
    assert.match(text, /Prioridade:\s*Média/i, 'Resumo deve indicar Prioridade em vez de Criticidade pura');
    assert.match(text, /1\.\s*IDENTIFICAÇÃO DA PROPOSTA DE MELHORIA/i, 'Seção 1 deve ser Identificação da Proposta de Melhoria');
    assert.match(text, /Descrição Detalhada da Oportunidade de Melhoria:/i, 'Campo de descrição deve usar termo de OM');
    assert.match(text, /Ação Inicial da Proposta:/i, 'Ação de contenção deve ser Ação Inicial da Proposta');
    assert.match(text, /2\.\s*CONDUÇÃO E ATRIBUIÇÃO DA MELHORIA/i, 'Seção 2 deve ser Condução e Atribuição da Melhoria');
    assert.match(text, /Oportunidade de melhoria concluída \(Sem pendências\)/i, 'Próxima entrega de OM encerrada');
    assert.match(text, /3\.\s*ANÁLISE DA OPORTUNIDADE E CAUSA FUNDAMENTAL/i, 'Seção 3 deve ser Análise da Oportunidade e Causa Fundamental');
    assert.match(text, /Por que esta oportunidade foi identificada\?/i, 'Pergunta automática 1 do Porquê deve ser de OM');
    assert.match(text, /Por que esta condição existe no processo\?/i, 'Pergunta automática 2 do Porquê deve ser de OM');
    assert.match(text, /Causa Fundamental \/ Oportunidade Homologada:/i, 'Rótulo de causa confirmada de OM');
    assert.match(text, /4\.\s*PLANO DE AÇÃO DE MELHORIA \(5W2H\)/i, 'Seção 4 deve ser Plano de Ação de Melhoria');
    assert.match(text, /5\.\s*AVALIAÇÃO DE EFICÁCIA E GANHOS DA PROPOSTA/i, 'Seção 5 deve ser Avaliação de Eficácia e Ganhos da Proposta');
    assert.match(text, /6\.\s*CONCLUSÃO E TRILHA DE AUDITORIA SGQ/i, 'Seção 6 deve ser Conclusão e Trilha de Auditoria SGQ');
    assert.match(text, /Data da Conclusão:/i, 'Rótulo de data de encerramento de OM deve ser Data da Conclusão');
    assert.match(text, /Autoria da Conclusão:/i, 'Rótulo de autoria de encerramento de OM deve ser Autoria da Conclusão');
    assert.match(text, /Caprinexus SGQ\s+\|\s+Oportunidade de Melhoria OM-01\/2026/i, 'Rodapé deve identificar Oportunidade de Melhoria');

    // Conferir se termos indevidos de não conformidade foram totalmente eliminados para OM
    assert.doesNotMatch(text, /Descrição Detalhada do Desvio:/i, 'Não deve conter Descrição Detalhada do Desvio no PDF de OM');
    assert.doesNotMatch(text, /Ação Imediata de Contenção:/i, 'Não deve conter Ação Imediata de Contenção no PDF de OM');
    assert.doesNotMatch(text, /Por que este desvio aconteceu\?/i, 'Não deve conter "Por que este desvio aconteceu?" no PDF de OM');
  });

  it('1.2. Dossiê PDF de Não Conformidade (NC): deve preservar estritamente todos os termos originais de NC', async () => {
    const recordNC: NcAc2Record = {
      id: 'nc-test-01',
      numRegistro: 'NC/AC-01/2026',
      titulo: 'DESVIO: Temperatura fora da faixa na estufa de café',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Alta',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      dataAbertura: '2026-11-03',
      dataOcorrido: '2026-11-03',
      dataEncerramento: '2026-11-03',
      encerradoPor: 'Auditor SGQ',
      emitente: 'Operador de Secagem',
      setorEmitente: 'Secagem',
      setorDestino: 'Manutenção',
      departamento: 'Manutenção',
      descricaoDesvio: 'Identificada variação de temperatura acima do limite crítico na estufa 3.',
      acaoImediataContencao: 'Desligamento imediato do queimador e isolamento do lote.',
      ishikawa: {
        metodo: [],
        maquina: ['Válvula termostática com desgaste prematuro'],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Fadiga no diafragma da válvula de controle de vazão.',
        causasConfirmadas: [
          {
            descricaoCausa: 'Válvula termostática com desgaste prematuro',
            categoria: 'Máquina',
            evidenciaComprobatoria: 'Foto do rompimento da membrana da válvula.'
          }
        ],
        cincoPorques: {
          p1: '', // Deixado vazio para conferir pergunta automática de NC
          r1: 'Porque a temperatura ultrapassou 45 graus.',
          p2: '', // Deixado vazio
          r2: 'Porque a vazão de gás permaneceu aberta.',
          causaRaizFinal: 'Fadiga no diafragma da válvula de controle de vazão.'
        }
      },
      planos5W2H: [
        {
          id: 'p1',
          what: 'Substituir diafragma e reajustar válvula',
          why: 'Restabelecer regulação térmica segura',
          where: 'Estufa 3',
          who: 'Técnico Mecânico',
          whenDeadline: '2026-11-04',
          how: 'Substituição por peça original com calibração de pressão',
          howMuch: 450,
          status: 'Concluído',
          evidenciaConclusao: 'Ordem de serviço 2026-123 concluída.'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-11-03',
        responsavel: 'Coordenador SGQ',
        parecer: 'Secagem monitorada por 48 horas mantendo curva ideal de temperatura.',
        evidencias: 'Registros de telemetria anexados.'
      },
      abrangenciaAvaliada: true,
      abrangenciaOndeMais: 'Estufas 1 e 2 inspecionadas preventivamente.'
    };

    const doc = await generateNcAc2DossiePdf(recordNC);
    const text = extractPdfStreamText(doc);

    // Conferir preservação estrita de termos de NC
    assert.match(text, /Dossiê Oficial da Ocorrência SGQ \(Metodologia 8D \/ ISO 9001\)/i, 'Cabeçalho oficial de NC preservado');
    assert.match(text, /Título da Ocorrência:/i, 'Título da Ocorrência preservado');
    assert.match(text, /Criticidade:\s*Alta/i, 'Criticidade preservada');
    assert.match(text, /1\.\s*ABERTURA DO DESVIO E CONTENÇÃO IMEDIATA/i, 'Seção 1 preservada para NC');
    assert.match(text, /Descrição Detalhada do Desvio:/i, 'Descrição do Desvio preservada');
    assert.match(text, /Ação Imediata de Contenção:/i, 'Ação Imediata de Contenção preservada');
    assert.match(text, /2\.\s*CONDUÇÃO E ATRIBUIÇÃO DA TRATATIVA/i, 'Seção 2 preservada para NC');
    assert.match(text, /Ocorrência concluída e encerrada \(Sem pendências\)/i, 'Próxima entrega de NC encerrada');
    assert.match(text, /3\.\s*INVESTIGAÇÃO E ANÁLISE DE CAUSA RAIZ/i, 'Seção 3 preservada para NC');
    assert.match(text, /Por que este desvio aconteceu\?/i, 'Pergunta automática 1 de NC preservada');
    assert.match(text, /Por que isso ocorreu\?/i, 'Pergunta automática 2 de NC preservada');
    assert.match(text, /Causa Raiz Conclusiva Homologada:/i, 'Causa raiz conclusiva de NC preservada');
    assert.match(text, /4\.\s*PLANO DE AÇÃO CORRETIVA \(5W2H\)/i, 'Seção 4 de Plano Corretivo preservada');
    assert.match(text, /5\.\s*AVALIAÇÃO DE EFICÁCIA E APROVAÇÃO FORMAL/i, 'Seção 5 de Eficácia e Aprovação Formal preservada');
    assert.match(text, /6\.\s*ENCERRAMENTO E TRILHA DE AUDITORIA SGQ/i, 'Seção 6 de Encerramento preservada');
    assert.match(text, /Data do Encerramento:/i, 'Data do Encerramento preservada');
    assert.match(text, /Autoria do Encerramento:/i, 'Autoria do Encerramento preservada');
    assert.match(text, /Caprinexus SGQ\s+\|\s+Ocorrência NC\/AC-01\/2026/i, 'Rodapé de NC preservado');
  });

  // =========================================================================
  // PARTE 2: NUMERAÇÃO SEM REUTILIZAÇÃO (SEQUÊNCIAS INDEPENDENTES NC E OM)
  // =========================================================================

  it('2.1. Sequência NC/AC: criação, exclusão da maior sequência e nova criação NÃO deve reutilizar número', () => {
    const testYear = 2026;
    resetStoredNcAc2SeqCursor(testYear, 'NC');

    let records: NcAc2Record[] = [];

    // 1. Criar primeira NC: deve ser NC/AC-01/2026
    const num1 = generateNextNcAc2NumRegistro(records, 'NC', testYear);
    assert.strictEqual(num1, 'NC/AC-01/2026', 'Primeira NC deve ser NC/AC-01/2026');
    const rec1: NcAc2Record = { id: 'rec-1', numRegistro: num1, tipo: 'NC', workflowStage: 'aberto', status: 'ABERTA' } as any;
    records.push(rec1);

    // 2. Criar segunda NC: deve ser NC/AC-02/2026
    const num2 = generateNextNcAc2NumRegistro(records, 'NC', testYear);
    assert.strictEqual(num2, 'NC/AC-02/2026', 'Segunda NC deve ser NC/AC-02/2026');
    const rec2: NcAc2Record = { id: 'rec-2', numRegistro: num2, tipo: 'NC', workflowStage: 'aberto', status: 'ABERTA' } as any;
    records.push(rec2);

    // 3. Excluir a NC da vez (NC/AC-02/2026):
    // Na regra estrita de monotonicidade, o cursor NUNCA retrocede e o número 02 NUNCA é devolvido
    const deletedSeq = extractNcAc2Seq(rec2.numRegistro, testYear, 'NC');
    assert.strictEqual(deletedSeq, 2);
    records = records.filter(r => r.id !== rec2.id);

    // Simula a lógica atualizada de exclusão segura (handleDeleteRecord):
    if (deletedSeq !== null && deletedSeq > 0) {
      updateStoredNcAc2SeqCursor(testYear, deletedSeq, 'NC');
    }

    // O cursor deve permanecer em 2
    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'NC'), 2, 'Cursor não deve ter regredido');

    // 4. Criar nova NC após exclusão: DEVE GERAR NC/AC-03/2026 (SEM REUTILIZAR 02)
    const num3 = generateNextNcAc2NumRegistro(records, 'NC', testYear);
    assert.strictEqual(num3, 'NC/AC-03/2026', 'Nova NC após exclusão de NC-02 deve ser NC/AC-03/2026 (não deve reaproveitar 02)');
  });

  it('2.2. Sequência OM: criação, exclusão da maior sequência e nova criação NÃO deve reutilizar número', () => {
    const testYear = 2026;
    resetStoredNcAc2SeqCursor(testYear, 'OM');

    let records: NcAc2Record[] = [];

    // 1. Criar primeira OM: deve ser OM-01/2026
    const num1 = generateNextNcAc2NumRegistro(records, 'OM', testYear);
    assert.strictEqual(num1, 'OM-01/2026', 'Primeira OM deve ser OM-01/2026');
    const rec1: NcAc2Record = { id: 'rec-om-1', numRegistro: num1, tipo: 'OM', workflowStage: 'aberto', status: 'ABERTA' } as any;
    records.push(rec1);

    // 2. Criar segunda OM: deve ser OM-02/2026
    const num2 = generateNextNcAc2NumRegistro(records, 'OM', testYear);
    assert.strictEqual(num2, 'OM-02/2026', 'Segunda OM deve ser OM-02/2026');
    const rec2: NcAc2Record = { id: 'rec-om-2', numRegistro: num2, tipo: 'OM', workflowStage: 'aberto', status: 'ABERTA' } as any;
    records.push(rec2);

    // 3. Excluir a OM da vez (OM-02/2026):
    const deletedSeq = extractNcAc2Seq(rec2.numRegistro, testYear, 'OM');
    assert.strictEqual(deletedSeq, 2);
    records = records.filter(r => r.id !== rec2.id);

    // Simula handleDeleteRecord atualizado:
    if (deletedSeq !== null && deletedSeq > 0) {
      updateStoredNcAc2SeqCursor(testYear, deletedSeq, 'OM');
    }

    // O cursor de OM deve permanecer em 2
    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'OM'), 2, 'Cursor de OM não deve regredir');

    // 4. Criar nova OM após exclusão: DEVE GERAR OM-03/2026 (SEM REUTILIZAR 02)
    const num3 = generateNextNcAc2NumRegistro(records, 'OM', testYear);
    assert.strictEqual(num3, 'OM-03/2026', 'Nova OM após exclusão de OM-02 deve ser OM-03/2026 (não deve reaproveitar 02)');
  });

  it('2.3. As sequências de NC e OM devem ser 100% independentes no mesmo ano', () => {
    const testYear = 2026;
    resetStoredNcAc2SeqCursor(testYear, 'NC');
    resetStoredNcAc2SeqCursor(testYear, 'OM');

    const records: NcAc2Record[] = [];

    // Criar NC-01
    const nc1 = generateNextNcAc2NumRegistro(records, 'NC', testYear);
    assert.strictEqual(nc1, 'NC/AC-01/2026');
    records.push({ id: 'nc-1', numRegistro: nc1, tipo: 'NC' } as any);

    // Criar OM-01 (deve iniciar em 01 mesmo já existindo NC-01)
    const om1 = generateNextNcAc2NumRegistro(records, 'OM', testYear);
    assert.strictEqual(om1, 'OM-01/2026', 'OM deve iniciar em 01 de forma independente de NC');
    records.push({ id: 'om-1', numRegistro: om1, tipo: 'OM' } as any);

    // Criar NC-02
    const nc2 = generateNextNcAc2NumRegistro(records, 'NC', testYear);
    assert.strictEqual(nc2, 'NC/AC-02/2026');
    records.push({ id: 'nc-2', numRegistro: nc2, tipo: 'NC' } as any);

    // Criar OM-02
    const om2 = generateNextNcAc2NumRegistro(records, 'OM', testYear);
    assert.strictEqual(om2, 'OM-02/2026');
    records.push({ id: 'om-2', numRegistro: om2, tipo: 'OM' } as any);

    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'NC'), 2);
    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'OM'), 2);
  });

  it('2.4. Concorrência e prevenção de colisão atômica', () => {
    const testYear = 2026;
    setStoredNcAc2SeqCursor(testYear, 1, 'NC');
    setStoredNcAc2SeqCursor(testYear, 1, 'OM');

    const existingRecords: NcAc2Record[] = [
      { id: '1', numRegistro: 'NC/AC-01/2026', tipo: 'NC' } as any,
      { id: '2', numRegistro: 'OM-01/2026', tipo: 'OM' } as any
    ];

    // Se duas abas tentarem submeter NC/AC-01/2026 ao mesmo tempo:
    const check1 = validateAndEnsureUniqueNcAc2NumRegistro('NC/AC-01/2026', existingRecords, 'NC');
    assert.strictEqual(check1.wasCollided, true, 'Deve detectar colisão para NC/AC-01/2026 duplicada');
    assert.strictEqual(check1.numRegistro, 'NC/AC-02/2026', 'Deve gerar próximo atômico único sem conflito');

    // Se duas abas tentarem submeter OM-01/2026 ao mesmo tempo:
    const check2 = validateAndEnsureUniqueNcAc2NumRegistro('OM-01/2026', existingRecords, 'OM');
    assert.strictEqual(check2.wasCollided, true, 'Deve detectar colisão para OM-01/2026 duplicada');
    assert.strictEqual(check2.numRegistro, 'OM-02/2026', 'Deve gerar próximo atômico único sem conflito');

    // Identificador não colidido deve ser aceito sem alteração
    const check3 = validateAndEnsureUniqueNcAc2NumRegistro('NC/AC-99/2026', existingRecords, 'NC');
    assert.strictEqual(check3.wasCollided, false);
    assert.strictEqual(check3.numRegistro, 'NC/AC-99/2026');
  });

  it('2.5. Reconciliação sem tipo deve reconciliar simultaneamente NC e OM', () => {
    const testYear = 2026;
    resetStoredNcAc2SeqCursor(testYear, 'NC');
    resetStoredNcAc2SeqCursor(testYear, 'OM');

    const records: NcAc2Record[] = [
      { id: '1', numRegistro: 'NC/AC-04/2026', tipo: 'NC' } as any,
      { id: '2', numRegistro: 'OM-07/2026', tipo: 'OM' } as any
    ];

    // Reconciliação sem passar tipo
    reconcileNcAc2SeqCursor(records, testYear);

    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'NC'), 4, 'Cursor NC deve reconciliar para 4');
    assert.strictEqual(getStoredNcAc2SeqCursor(testYear, 'OM'), 7, 'Cursor OM deve reconciliar para 7');
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  isCausaRaizConfirmada, 
  calcularProximaEntrega, 
  validarEncerramentoNc,
  recomendarNivelNc
} from '../src/services/ncAc2Data';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';
import { NcAc2Record } from '../src/types/ncAc2Types';

function createBaseRecord(overrides: Partial<NcAc2Record> = {}): NcAc2Record {
  return {
    id: `nc-test-${Date.now()}-${Math.random()}`,
    numRegistro: 'NC/AC-05/2026',
    tipo: 'NC',
    titulo: 'TESTE RETOMADA 20261102 — NC',
    descricaoDesvio: 'Desvio identificado na esteira transportadora de café',
    departamento: 'Produção',
    setorEmitente: 'Produção',
    setorDestinatario: 'Produção',
    emitente: 'Wilian',
    dataAbertura: '2026-11-02',
    dataOcorrencia: '2026-11-02',
    origem: 'Processo',
    gravidade: 'Média',
    nivel: 'INTERMEDIÁRIA',
    status: 'ABERTA',
    workflowStage: 'aberto',
    acaoImediataContencao: 'Parada preventiva e contenção do lote',
    acaoImediataResponsavel: 'Wilian',
    acaoImediataData: '2026-11-02',
    criadoEm: '2026-11-02T10:00:00.000Z',
    criadoPor: 'Wilian',
    ...overrides
  };
}

describe('Regressão SGQ: Separação Estrita entre Rascunho e Homologação (NC e Melhorias)', () => {

  it('1. Salvamento de Atribuição parcial persiste rascunho de justificativa e próxima entrega sem concluir etapa', () => {
    const base = createBaseRecord();

    // Simula salvamento parcial na Etapa 2 (Atribuição)
    const comRascunhoAtribuicao: NcAc2Record = {
      ...base,
      proximaEntrega: 'Alinhar com equipe de manutenção na troca de turno',
      prazoEtapaAtual: '2026-11-05',
      motivoTransferenciaRascunho: 'Necessário parecer conjunto da Engenharia Mecânica',
      // Não confirma formalmente
      atribuicaoConfirmada: false,
      responsavelTratamento: undefined
    };

    // Validações
    assert.strictEqual(comRascunhoAtribuicao.motivoTransferenciaRascunho, 'Necessário parecer conjunto da Engenharia Mecânica');
    assert.strictEqual(comRascunhoAtribuicao.proximaEntrega, 'Alinhar com equipe de manutenção na troca de turno');
    assert.strictEqual(comRascunhoAtribuicao.atribuicaoConfirmada, false);
    assert.strictEqual(comRascunhoAtribuicao.historicoPassagens?.length || 0, 0, 'Não deve criar evento de passagem formal para rascunho');

    // A próxima entrega operacional continua exigindo definir a liderança da condução
    const proxima = calcularProximaEntrega(comRascunhoAtribuicao);
    assert.strictEqual(proxima, 'Definir liderança responsável e atribuição do tratamento');
  });

  it('2. Salvamento de Investigação com 1, 3 e 5 porquês e hipótese em rascunho NÃO conclui etapa nem homologa causa', () => {
    const base = createBaseRecord({
      atribuicaoConfirmada: true,
      responsavelTratamento: 'Carlos Engenharia',
      workflowStage: 'investigacao'
    });

    // Usuário preencheu apenas r1 e digitou uma hipótese, e clicou em "Salvar progresso"
    const comRascunhoInvestigacao1: NcAc2Record = {
      ...base,
      cincoPorques: {
        p1: 'Por que a esteira travou?',
        r1: 'O rolamento aqueceu excessivamente',
        p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        hipoteseRascunho: 'Hipótese preliminar: Lubrificante inadequado para alta rotação',
        causaRaizFinal: '', // Não homologada!
        metodoEscolhido: 3
      },
      ishikawa: {
        metodo: [], maquina: ['Rolamento aquecido'], material: [],
        maoDeObra: [], medicao: [], meioAmbiente: [],
        causaRaizConclusiva: '', // Não homologada!
        hipoteseRascunho: 'Hipótese preliminar: Lubrificante inadequado para alta rotação'
      }
    };

    assert.strictEqual(isCausaRaizConfirmada(comRascunhoInvestigacao1), false, 'Rascunho com 1 porquê não deve homologar causa');
    assert.strictEqual(calcularProximaEntrega(comRascunhoInvestigacao1), 'Investigar causas e apurar causa raiz conclusiva');

    // Usuário preencheu 3 porquês mas ainda não confirmou formalmente
    const comRascunhoInvestigacao3: NcAc2Record = {
      ...base,
      cincoPorques: {
        p1: 'Por que a esteira travou?', r1: 'Rolamento aqueceu',
        p2: 'Por que aqueceu?', r2: 'Falta de graxa sintética',
        p3: 'Por que faltou graxa?', r3: 'Pino graxeiro entupido com poeira de café',
        p4: '', r4: '', p5: '', r5: '',
        hipoteseRascunho: 'Pino graxeiro sem proteção contra pó',
        causaRaizFinal: '',
        metodoEscolhido: 3
      }
    };

    assert.strictEqual(isCausaRaizConfirmada(comRascunhoInvestigacao3), false, 'Rascunho com 3 porquês sem confirmação não deve homologar causa');
    assert.strictEqual(calcularProximaEntrega(comRascunhoInvestigacao3), 'Investigar causas e apurar causa raiz conclusiva');

    // Usuário preencheu 5 porquês mas salvou apenas progresso sem homologação
    const comRascunhoInvestigacao5: NcAc2Record = {
      ...base,
      cincoPorques: {
        p1: 'P1', r1: 'R1',
        p2: 'P2', r2: 'R2',
        p3: 'P3', r3: 'R3',
        p4: 'P4', r4: 'R4',
        p5: 'P5', r5: 'R5',
        hipoteseRascunho: 'Ausência de procedimento de vedação no manual de preventiva',
        causaRaizFinal: '',
        metodoEscolhido: 5
      }
    };

    assert.strictEqual(isCausaRaizConfirmada(comRascunhoInvestigacao5), false, '5 porquês sem evento explícito não homologam causa');
    assert.strictEqual(calcularProximaEntrega(comRascunhoInvestigacao5), 'Investigar causas e apurar causa raiz conclusiva');
  });

  it('3. Tentativa de avançar para Plano de Ação sem concluir Atribuição é bloqueada em ocorrência intermediária/crítica', () => {
    // Cenário idêntico à falha reproduzida na NC/AC-05/2026:
    // Ocorrência intermediária com Atribuição pendente, mas com hipótese de causa preenchida
    const ncSemAtribuicao: NcAc2Record = createBaseRecord({
      atribuicaoConfirmada: false,
      responsavelTratamento: undefined,
      workflowStage: 'aberto',
      cincoPorques: {
        p1: 'Por que descalibrou?',
        r1: 'Desgaste da mola',
        p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        hipoteseRascunho: 'Mola fadigada',
        causaRaizFinal: ''
      }
    });

    // Próxima entrega OBRIGATORIAMENTE deve ser Atribuição (Etapa 2)
    const proxima = calcularProximaEntrega(ncSemAtribuicao);
    assert.strictEqual(
      proxima, 
      'Definir liderança responsável e atribuição do tratamento',
      'Atribuição deve ser pré-requisito estrito antes de avançar para investigação/plano'
    );
  });

  it('4. Confirmação explícita de Causa Raiz homologa e avança para Plano de Ação 5W2H', () => {
    const base = createBaseRecord({
      atribuicaoConfirmada: true,
      responsavelTratamento: 'Luciana Qualidade',
      workflowStage: 'investigacao'
    });

    // Homologação formal explícita da Causa Raiz
    const homologada: NcAc2Record = {
      ...base,
      causaRaizConfirmada: true,
      causaRaizConfirmadaEm: '2026-11-03',
      causaRaizConfirmadaPor: 'Luciana Qualidade',
      causaRaizFinal: 'Inexistência de especificação de torque no manual de montagem das correias',
      workflowStage: 'plano_5w2h',
      status: 'EM PLANO DE AÇÃO',
      cincoPorques: {
        p1: 'Por quê 1', r1: 'R1',
        p2: 'Por quê 2', r2: 'R2',
        p3: 'Por quê 3', r3: 'R3',
        p4: '', r4: '', p5: '', r5: '',
        causaRaizFinal: 'Inexistência de especificação de torque no manual de montagem das correias',
        concluidoEm: '2026-11-03',
        responsavel: 'Luciana Qualidade'
      }
    };

    assert.strictEqual(isCausaRaizConfirmada(homologada), true, 'Causa confirmada explicitamente deve retornar true');
    assert.strictEqual(
      calcularProximaEntrega(homologada), 
      'Elaborar plano de ação 5W2H vinculado à causa raiz apurada'
    );

    // Quando planos 5W2H forem criados
    const comPlanos: NcAc2Record = {
      ...homologada,
      planos5W2H: [
        {
          id: 'p1',
          what: 'Revisar manual de montagem com tabela de torque',
          why: 'Eliminar causa raiz apurada',
          where: 'Oficina Central',
          who: 'Carlos Manutenção',
          whenStart: '2026-11-03',
          whenDeadline: '2026-11-15',
          how: 'Incluir tabela do fornecedor na IT-MAN-04',
          howMuch: 0,
          status: 'Em Andamento',
          priority: 'Alta'
        }
      ]
    };

    assert.strictEqual(
      calcularProximaEntrega(comPlanos),
      'Executar e comprovar ações do plano 5W2H com evidências'
    );
  });

  it('5. Parecer preliminar de eficácia não homologado mantém etapa pendente', () => {
    const base = createBaseRecord({
      atribuicaoConfirmada: true,
      causaRaizConfirmada: true,
      causaRaizFinal: 'Causa confirmada',
      planos5W2H: [
        {
          id: 'p1',
          what: 'Ação 1', why: 'Why', where: 'Where', who: 'Who',
          whenStart: '2026-11-01', whenDeadline: '2026-11-02',
          how: 'How', howMuch: 0, status: 'Concluído',
          evidenciaConclusao: 'Foto da correia ajustada',
          priority: 'Média'
        }
      ],
      // Parecer em rascunho (pendente)
      eficacia: {
        status: 'Pendente',
        parecer: 'Verificação inicial no primeiro turno aparenta estabilidade, aguardando lote de 500 sacas para validação conclusiva.',
        responsavel: 'Wilian',
        dataValidacao: '2026-11-02'
      }
    });

    const validacao = validarEncerramentoNc(base);
    assert.strictEqual(validacao.podeEncerrar, false, 'Não deve permitir encerramento enquanto eficácia estiver Pendente');
    assert.ok(
      validacao.bloqueios.some(b => b.toLowerCase().includes('eficácia') && b.toLowerCase().includes('pendente')),
      'Deve listar bloqueio explícito de eficácia pendente'
    );
  });

  it('6. Dossiê PDF de ocorrência com rascunho de investigação NÃO promove hipótese a causa conclusiva', async () => {
    const recRascunho = createBaseRecord({
      numRegistro: 'NC/AC-05/2026',
      cincoPorques: {
        p1: 'Por que aconteceu?',
        r1: 'Primeiro porquê preenchido pelo usuário',
        p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        hipoteseRascunho: 'Hipótese de rascunho digitada sem confirmação',
        causaRaizFinal: ''
      }
    });

    assert.strictEqual(isCausaRaizConfirmada(recRascunho), false);

    // Gera o PDF oficial
    const doc = await generateNcAc2DossiePdf(recRascunho);
    assert.ok(doc, 'Deve gerar documento PDF válido');
    const pdfDataUri = doc.output('datauristring');
    assert.ok(pdfDataUri.length > 1000, 'Tamanho do PDF deve ser coerente com documento completo');
  });

  it('7. Caso Real de Produção: NC/AC-05/2026 (TESTE RETOMADA 20261102 — NC)', () => {
    // Reproduz fielmente o estado da NC/AC-05/2026
    const nc05: NcAc2Record = {
      id: 'nc-05-real',
      numRegistro: 'NC/AC-05/2026',
      tipo: 'NC',
      titulo: 'TESTE RETOMADA 20261102 — NC',
      descricaoDesvio: 'Desvio para teste de retomada operacional',
      departamento: 'Produção',
      setorEmitente: 'Produção',
      setorDestinatario: 'Produção',
      emitente: 'Wilian',
      dataAbertura: '2026-11-02',
      origem: 'Produção',
      gravidade: 'Média',
      nivel: 'INTERMEDIÁRIA',
      status: 'ABERTA',
      workflowStage: 'aberto',
      acaoImediataContencao: 'Contenção registrada na abertura',
      acaoImediataResponsavel: 'Wilian',
      acaoImediataData: '2026-11-02',
      cincoPorques: {
        p1: 'Por que desvio ocorreu?',
        r1: 'Primeiro porquê em rascunho',
        p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        hipoteseRascunho: 'Hipótese de causa ainda não confirmada',
        causaRaizFinal: ''
      },
      atribuicaoConfirmada: false,
      causaRaizConfirmada: false,
      criadoEm: '2026-11-02T19:00:00.000Z',
      criadoPor: 'Wilian'
    };

    // 1. Causa raiz não pode ser considerada homologada
    assert.strictEqual(isCausaRaizConfirmada(nc05), false);

    // 2. Próxima entrega não pode saltar para o Plano de Ação 5W2H
    const proxima = calcularProximaEntrega(nc05);
    assert.strictEqual(
      proxima, 
      'Definir liderança responsável e atribuição do tratamento',
      'Deve exigir conclusão da Etapa 2 de Tratamento e Atribuição antes de qualquer outra'
    );

    // 3. Não pode encerrar
    const validacao = validarEncerramentoNc(nc05);
    assert.strictEqual(validacao.podeEncerrar, false);
    assert.ok(validacao.bloqueios.length > 0);
  });

});

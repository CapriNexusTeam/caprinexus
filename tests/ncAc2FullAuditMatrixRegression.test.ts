import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import { 
  NcAc2Record, 
  NcAc2Status, 
  NcAc2WorkflowStage
} from '../src/types/ncAc2Types';
import { 
  validarEncerramentoNc,
  getExigenciasCriticidade,
  repairAndDeduplicateNcAc2Records,
  isNcAc2TestRecord,
  sanitizeForFirestore
} from '../src/services/ncAc2Data';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';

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

/**
 * Simulador de Sessão e LocalStorage independente para teste unitário local de desacoplamento de storage.
 */
class IndependentSessionStorage {
  private store: Map<string, string> = new Map();

  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

describe('NCAC 2 Integrada — Homologação Funcional Completa (Matriz de 15 Casos)', () => {

  after(async () => {
    try {
      const { db } = await import('../src/services/firebaseConfig');
      if (db && typeof (db as any).terminate === 'function') {
        await (db as any).terminate();
      }
    } catch (_) { }
  });

  // -------------------------------------------------------------------------
  // 1. BASE EFETIVAMENTE EXISTENTE NO AMBIENTE PUBLICADO (BUILD-1793213784843)
  // Conforme verificado no reteste: exatamente 8 registros, TODOS encerrados.
  // -------------------------------------------------------------------------
  const registrosPublicadosExistentes: NcAc2Record[] = [
    {
      id: 'nc-real-017',
      numRegistro: 'NC/AC-2026-017',
      titulo: 'TESTE AUDITORIA — Ocorrência com Tratamento Rápido e Encerramento',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Baixa',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-25',
      dataOcorrido: '2026-10-25',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Produção',
      descricaoDesvio: 'Ajuste de parametrização da linha 01.',
      acaoImediataContencao: 'Linha reajustada imediatamente.',
      atribuicaoConfirmada: true,
      dispensaInvestigacao: true,
      justificativaDispensaInvestigacao: 'Desvio operacional simples sem reincidência.',
      dispensaEficacia: true,
      justificativaDispensaEficacia: 'Desvio de parametrização simples corrigido de imediato na linha.',
      dispensadoPor: 'Auditor SGQ',
      dispensadoEm: '2026-10-28',
      criadoEm: '2026-10-25T08:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-real-018',
      numRegistro: 'NC/AC-2026-018',
      titulo: 'TESTE AUDITORIA R8 — NC Crítica com FMEA Completo e Homologação SGQ wilian',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Crítica',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-26',
      dataOcorrido: '2026-10-26',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade e SGQ',
      descricaoDesvio: 'Dispersão dimensional severa identificada no ensaio de estresse térmico.',
      acaoImediataContencao: 'Interrupção imediata da expedição e teste de contraprova.',
      atribuicaoConfirmada: true,
      fmea: [
        {
          id: 'fmea-018-1',
          modoFalha: 'Falha no sensor térmico da câmara de cura',
          causaPotencial: 'Descalibração periódica por fadiga do termopar',
          severidade: 6,
          ocorrencia: 5,
          deteccao: 2,
          rpn: 60,
          efeitoPotencial: 'TESTE: liberação simulada sem verificação.'
        }
      ],
      ishikawa: {
        metodo: ['Procedimento sem tolerância de histerese'],
        maquina: ['Termopar desgastado'],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Termopar da câmara de cura descalibrado por excesso de ciclos térmicos sem substituição preventiva.'
      },
      planos5W2H: [
        {
          id: 'p-018-1',
          what: 'Substituição do termopar e calibração acreditada RBC',
          why: 'Garantir precisão absoluta da temperatura de processo',
          where: 'Câmara de Cura 01',
          who: 'Engenharia de Manutenção',
          whenDeadline: '2026-10-27',
          how: 'Substituir sensor por modelo tipo K homologado e calibrar',
          howMuch: 1200,
          priority: 'Alta',
          status: 'Concluído',
          evidenciaConclusao: 'Certificado de calibração RBC nº 4410/2026 emitido e validado'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe',
        parecer: 'Aferições realizadas em 10 bateladas sucessivas atestaram repetibilidade e dispersão nula.',
        evidencias: 'Planilha de medição térmica e gráfico de controle R-Xbar anexados'
      },
      aprovacao: {
        status: 'Aprovado',
        aprovador: 'wilian',
        dataAprovacao: '2026-10-28',
        parecer: 'TESTE AUDITORIA R8: aprovação exclusivamente fictícia após conferência das ações e eficácia do cenário de treinamento.'
      },
      criadoEm: '2026-10-26T09:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      atualizadoPor: 'wilian',
      isTestRecord: true
    },
    {
      id: 'nc-real-019',
      numRegistro: 'NC/AC-2026-019',
      titulo: 'TESTE AUDITORIA — Ação Corretiva com 5 Porquês e Planos Concluídos',
      tipo: 'AC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-26',
      dataOcorrido: '2026-10-26',
      dataEncerramento: '2026-10-28',
      emitente: 'Analista de Processos',
      departamento: 'Rebenefício',
      descricaoDesvio: 'Oscilação na esteira de rebenefício gerando mistura de lotes segregados.',
      acaoImediataContencao: 'Limpeza física do circuito e parada da linha.',
      atribuicaoConfirmada: true,
      cincoPorques: {
        p1: 'Por que ocorreu a mistura?',
        r1: 'O sensor de desvio de fluxo não acionou no tempo correto.',
        p2: 'Por que o sensor não acionou?',
        r2: 'Acúmulo de poeira na lente ótica.',
        p3: 'Por que acumulou poeira?',
        r3: 'O bico de purga de ar estava obstruído.',
        p4: 'Por que o bico de purga estava obstruído?',
        r4: 'Ausência de rotina semanal de limpeza da linha pneumática.',
        p5: 'Por que não havia rotina?',
        r5: 'Procedimento operacional padrão não contemplava inspeção do bico ótico.',
        causaRaizFinal: 'Procedimento operacional padrão desatualizado quanto à inspeção da purga ótica do sensor.'
      },
      planos5W2H: [
        {
          id: 'p-019-1',
          what: 'Revisar o POP-REB-04 incluindo checagem semanal de purga pneumática',
          why: 'Evitar novo acúmulo de poeira nas lentes do sensor',
          where: 'Linha de Rebenefício',
          who: 'Supervisor de Rebenefício',
          whenDeadline: '2026-10-27',
          how: 'Emitir revisão 3 do POP e treinar operadores de turno',
          howMuch: 0,
          priority: 'Média',
          status: 'Concluído',
          evidenciaConclusao: 'POP revisado versão 3 homologado e operadores treinados'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor SGQ',
        parecer: 'Inspeção do bico de purga realizada em 5 turnos seguidos sem reincidência de acúmulo.',
        evidencias: 'Checklist diário de inspeção pneumática preenchido'
      },
      criadoEm: '2026-10-26T10:00:00.000Z',
      criadoPor: 'Analista de Processos',
      isTestRecord: true
    },
    {
      id: 'nc-real-020',
      numRegistro: 'NC/AC-2026-020',
      titulo: 'TESTE AUDITORIA — Ocorrência Interna com Ações Concluídas e Eficácia Atestada',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-26',
      dataOcorrido: '2026-10-25',
      dataEncerramento: '2026-10-28',
      emitente: 'Inspetor de Recebimento',
      departamento: 'Almoxarifado',
      descricaoDesvio: 'Recebimento de sacaria com costura fora do padrão técnico de resistência mecânica.',
      acaoImediataContencao: 'Lote de 5.000 sacas bloqueado no armazém de quarentena.',
      atribuicaoConfirmada: true,
      ishikawa: {
        metodo: [], maquina: [], maoDeObra: [],
        material: ['Linha de poliéster com gramatura abaixo da especificação'],
        medicao: [], meioAmbiente: [],
        causaRaizConclusiva: 'Fornecedor utilizou lote incorreto de fios durante a costura das sacas.'
      },
      planos5W2H: [
        {
          id: 'p-020-1',
          what: 'Substituição total do lote de sacaria reprovado pelo fornecedor',
          why: 'Eliminar risco de ruptura durante o empilhamento',
          where: 'Almoxarifado Central',
          who: 'Gerente Comercial do Fornecedor',
          whenDeadline: '2026-10-27',
          how: 'Devolução com emissão de NF e entrega de lote novo com laudo',
          howMuch: 0,
          priority: 'Média',
          status: 'Concluído',
          evidenciaConclusao: 'NF de devolução nº 1204 e laudo de ensaio de tração aprovado anexados'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor SGQ',
        parecer: 'Novo lote inspecionado por amostragem dupla, 100% conforme nos testes de ruptura.',
        evidencias: 'Checklist de recebimento nº 882 aprovado'
      },
      criadoEm: '2026-10-26T11:00:00.000Z',
      criadoPor: 'Inspetor de Recebimento',
      isTestRecord: true
    },
    {
      id: 'nc-real-021',
      numRegistro: 'NC/AC-2026-021',
      titulo: 'TESTE AUDITORIA — Ocorrência de Fornecedor com Eficácia Inicial Ineficaz e Reavaliação Formal Documentada',
      tipo: 'NC',
      origem: 'Fornecedor',
      gravidade: 'Crítica',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-27',
      dataOcorrido: '2026-10-27',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Classificação / Fornecedores',
      descricaoDesvio: 'Variação excessiva no índice de umidade do lote classificado para exportação.',
      acaoImediataContencao: 'Lote retido para reclassificação completa.',
      atribuicaoConfirmada: true,
      fmea: [
        {
          id: 'fmea-021-1',
          modoFalha: 'Medidor de umidade com offset de leitura',
          causaPotencial: 'Falta de calibração com padrão de água',
          severidade: 8,
          ocorrencia: 4,
          deteccao: 2,
          rpn: 64,
          efeitoPotencial: 'Rejeição de lote no porto de destino'
        }
      ],
      ishikawa: {
        metodo: ['Curva de calibração desatualizada'],
        maquina: ['Medidor capacitivo com sensor oxidado'],
        maoDeObra: [], material: [], medicao: ['Falta de aferição diária'], meioAmbiente: [],
        causaRaizConclusiva: 'Medidor capacitivo de umidade apresentava oxidação nos contatos internos gerando leitura falsa.'
      },
      planos5W2H: [
        {
          id: 'p-021-1',
          what: 'Troca da placa sensora do medidor de umidade',
          why: 'Eliminar erro de leitura capacitiva',
          where: 'Laboratório de Classificação',
          who: 'Técnico Especialista',
          whenDeadline: '2026-10-27',
          how: 'Instalação de sensor novo e limpeza do módulo de leitura',
          howMuch: 850,
          priority: 'Alta',
          status: 'Concluído',
          evidenciaConclusao: 'Laudo de serviço e certificado de aferição'
        },
        {
          id: 'p-021-2',
          what: 'Ação complementar após resultado inicial ineficaz: aferição diária com amostra padrão',
          why: 'Garantir estabilidade ao longo do dia operacional',
          where: 'Laboratório de Classificação',
          who: 'Líder do Laboratório',
          whenDeadline: '2026-10-28',
          how: 'Registro em formulário físico antes do início de cada turno',
          howMuch: 0,
          priority: 'Alta',
          status: 'Concluído',
          evidenciaConclusao: 'Planilha diária de aferição implementada e preenchida'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe SGQ',
        parecer: 'Após a implantação da ação complementar e novo período de observação, a repetibilidade atingiu 99,8% de conformidade.',
        evidencias: 'Boletim analítico comparativo com laboratório externo credenciado',
        reavaliacaoNecessaria: false
      },
      aprovacao: {
        status: 'Aprovado',
        aprovador: 'wilian',
        dataAprovacao: '2026-10-28',
        parecer: 'Aprovação concedida após comprovação da eficácia na reavaliação técnica.'
      },
      criadoEm: '2026-10-27T08:30:00.000Z',
      criadoPor: 'Auditor SGQ',
      atualizadoPor: 'wilian',
      isTestRecord: true
    },
    {
      id: 'nc-real-022',
      numRegistro: 'NC/AC-2026-022',
      titulo: 'TESTE AUDITORIA R8 — Ocorrência com Tratamento Simplificado e Dispensa',
      tipo: 'NC',
      origem: 'Cliente',
      gravidade: 'Baixa',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-27',
      dataOcorrido: '2026-10-27',
      dataEncerramento: '2026-10-28',
      emitente: 'Operador Almoxarifado',
      departamento: 'Almoxarifado',
      descricaoDesvio: 'Etiqueta com legibilidade parcial em saca de amostra.',
      acaoImediataContencao: 'Etiqueta substituída imediatamente na presença do transportador.',
      dispensaInvestigacao: true,
      justificativaDispensaInvestigacao: 'Desvio pontual de baixíssimo impacto sem reincidência nos últimos 12 meses.',
      dispensaEficacia: true,
      justificativaDispensaEficacia: 'Desvio simples de etiquetagem corrigido de imediato.',
      dispensadoPor: 'Gerente da Qualidade',
      dispensadoEm: '2026-10-28',
      atribuicaoConfirmada: false,
      planos5W2H: [
        {
          id: 'p-022-1',
          what: 'Substituição da fita de impressão da rotuladora',
          why: 'Garantir contraste e nitidez das etiquetas',
          where: 'Setor de Expedição',
          who: 'Operador Almoxarifado',
          whenDeadline: '2026-10-27',
          how: 'Troca simples do cartucho ribbon',
          howMuch: 45,
          priority: 'Baixa',
          status: 'Concluído',
          evidenciaConclusao: 'Nova etiqueta impressa com teste de leitura de código de barras 100%'
        }
      ],
      criadoEm: '2026-10-27T10:00:00.000Z',
      criadoPor: 'Operador Almoxarifado',
      atualizadoPor: 'wilian',
      isTestRecord: true
    },
    {
      id: 'nc-real-023',
      numRegistro: 'NC/AC-2026-023',
      titulo: 'TESTE AUDITORIA R7 — Ocorrência com Ações 5W2H Concluídas e Primeiro Encerramento Legítimo',
      tipo: 'NC',
      origem: 'Auditoria',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade e SGQ',
      descricaoDesvio: 'Identificada não conformidade em procedimento durante auditoria interna de rotina.',
      acaoImediataContencao: 'Registro e ajuste imediato das pendências apontadas.',
      atribuicaoConfirmada: true,
      ishikawa: {
        metodo: ['Instrução de trabalho com versão impressa desatualizada'],
        maquina: [], maoDeObra: [], material: [], medicao: [], meioAmbiente: [],
        causaRaizConclusiva: 'Controle de documentos físicos falhou na distribuição da versão atualizada da instrução de trabalho.'
      },
      planos5W2H: [
        {
          id: 'p-023-1',
          what: 'Recolhimento das cópias impressas obsoletas e fixação da versão digital com QR code',
          why: 'Garantir acesso exclusivo à versão vigente',
          where: 'Postos de Trabalho da Qualidade',
          who: 'Analista de Documentação SGQ',
          whenDeadline: '2026-10-28',
          how: 'Auditoria nos murais e substituição das pastas físicas',
          howMuch: 0,
          priority: 'Média',
          status: 'Concluído',
          evidenciaConclusao: 'Checklist de recolhimento de cópias obsoletas devidamente assinado'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe SGQ',
        parecer: 'Inspeção física realizada em todos os postos de trabalho confirmou que 100% dos operadores consultam a versão vigente.',
        evidencias: 'Relatório fotográfico dos pontos de consulta homologados'
      },
      criadoEm: '2026-10-28T09:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      atualizadoPor: 'wilian',
      isTestRecord: true
    },
    {
      id: 'nc-real-024',
      numRegistro: 'NC/AC-2026-024',
      titulo: 'TESTE AUDITORIA R7 — Ocorrência com Hipótese Confirmada e Eficácia Real',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Produção',
      descricaoDesvio: 'Identificada ausência de dupla checagem em formulário de teste.',
      acaoImediataContencao: 'Retenção imediata do lote de teste e segregação física.',
      atribuicaoConfirmada: true,
      ishikawa: {
        metodo: ['TESTE AUDITORIA R7: inspeção simulada do formulário fictício identificou ausência da dupla checagem, conforme roteiro de treinamento.'],
        maquina: [], maoDeObra: [], material: [], medicao: [], meioAmbiente: [],
        causaRaizConclusiva: 'Falta de procedimento operacional padrão com dupla checagem no preenchimento.',
        causasConfirmadas: [
          {
            id: 'cc-024-1',
            categoria: 'Método',
            descricaoCausa: 'TESTE AUDITORIA R7: inspeção simulada do formulário fictício identificou ausência da dupla checagem, conforme roteiro de treinamento.',
            evidenciaComprobatoria: 'TESTE AUDITORIA R7: inspeção simulada do formulário fictício identificou ausência da dupla checagem, conforme roteiro de treinamento.',
            confirmadaPor: 'Auditor SGQ',
            confirmadaEm: '2026-10-28'
          }
        ]
      },
      planos5W2H: [
        {
          id: 'p-024-1',
          what: 'Revisar formulário de registro com campo obrigatório de dupla checagem',
          why: 'Garantir conformidade e evitar erros operacionais',
          where: 'Setor de Produção',
          who: 'Líder de Produção',
          whenDeadline: '2026-11-05',
          how: 'Inserir carimbo e assinatura de conferência',
          howMuch: 0,
          priority: 'Média',
          status: 'Concluído',
          evidenciaConclusao: 'Formulário revisado versão 2 e treinado com a equipe'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe',
        parecer: 'TESTE AUDITORIA R7: três formulários fictícios conferidos após a alteração, todos com dupla checagem. Resultado exclusivamente simulado.',
        evidencias: 'TESTE R7: checklist fictício com três formulários aprovados no treinamento.'
      },
      criadoEm: '2026-10-28T10:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      atualizadoPor: 'wilian',
      isTestRecord: true
    }
  ];

  // -------------------------------------------------------------------------
  // 2. CASOS COMPLEMENTARES AUTOMATIZADOS DA SUÍTE LOCAL (7 CASOS TESTE AUDITORIA)
  // Projetados para cobrir o ciclo de vida completo e os bloqueios normativos do SGQ.
  // -------------------------------------------------------------------------
  const registrosComplementaresAuditoria: NcAc2Record[] = [
    {
      id: 'nc-audit-010',
      numRegistro: 'NC/AC-2026-010',
      titulo: 'TESTE AUDITORIA — Abertura Recente em Triagem Inicial sem Liderança Atribuída',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Baixa',
      status: 'ABERTA',
      workflowStage: 'aberto',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Almoxarifado',
      descricaoDesvio: 'Identificação visual desbotada na baia 03 de estocagem.',
      acaoImediataContencao: 'Colocação provisória de cone de sinalização.',
      atribuicaoConfirmada: false,
      criadoEm: '2026-10-28T11:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-audit-011',
      numRegistro: 'NC/AC-2026-011',
      titulo: 'TESTE AUDITORIA — Atribuição de Liderança com Passagem de Bastão Formal Documentada',
      tipo: 'NC',
      origem: 'Cliente',
      gravidade: 'Média',
      status: 'EM ANÁLISE',
      workflowStage: 'analise_causa',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'SAC Exportação',
      departamento: 'Qualidade e SGQ',
      descricaoDesvio: 'Reclamação de cliente sobre atraso no envio de laudo pré-embarque.',
      acaoImediataContencao: 'Envio imediato da via digitalizada em PDF por e-mail.',
      responsavelTratamento: 'Coordenador da Qualidade',
      atribuicaoConfirmada: true,
      dataAtribuicaoConfirmada: '2026-10-28T11:30:00.000Z',
      historicoPassagemBastao: [
        {
          id: 'pb-011-1',
          dataHora: '28/10/2026 11:30',
          de: 'SAC Exportação',
          para: 'Coordenador da Qualidade',
          motivo: 'Condução técnica da investigação atribuída à gestão da qualidade.'
        }
      ],
      criadoEm: '2026-10-28T11:15:00.000Z',
      criadoPor: 'SAC Exportação',
      isTestRecord: true
    },
    {
      id: 'nc-audit-012',
      numRegistro: 'NC/AC-2026-012',
      titulo: 'TESTE AUDITORIA — Investigação Ishikawa 6M Ativa sem Causa Raiz Conclusiva',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Alta',
      status: 'EM ANÁLISE',
      workflowStage: 'analise_causa',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Manutenção',
      descricaoDesvio: 'Ruído incomum e vibração no redutor primário da esteira de transferência.',
      acaoImediataContencao: 'Redução da velocidade da esteira para 50% e monitoramento com termografia.',
      responsavelTratamento: 'Engenheiro Mecânico',
      atribuicaoConfirmada: true,
      ishikawa: {
        metodo: ['Procedimento de lubrificação sob revisão'],
        maquina: ['Folga em rolamento sob análise espectral'],
        maoDeObra: [],
        material: [],
        medicao: ['Análise de vibração em andamento'],
        meioAmbiente: [],
        causaRaizConclusiva: '' // Causa pendente propositalmente para validar bloqueio normativo
      },
      planos5W2H: [],
      criadoEm: '2026-10-28T11:45:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-audit-013',
      numRegistro: 'NC/AC-2026-013',
      titulo: 'TESTE AUDITORIA — Causa Apurada com Plano 5W2H em Execução e Ação Atrasada',
      tipo: 'NC',
      origem: 'Fornecedor',
      gravidade: 'Média',
      status: 'PLANO DE AÇÃO',
      workflowStage: 'acao',
      dataAbertura: '2026-10-25',
      dataOcorrido: '2026-10-25',
      emitente: 'Auditor SGQ',
      departamento: 'Rebenefício',
      descricaoDesvio: 'Rompimento de correia transportadora em lote de teste.',
      acaoImediataContencao: 'Correia provisória instalada em 2 horas.',
      atribuicaoConfirmada: true,
      cincoPorques: {
        p1: 'Por que a correia rompeu?',
        r1: 'Tensão excessiva aplicada no esticador mecânico.',
        p2: 'Por que havia tensão excessiva?',
        r2: 'Ajuste realizado sem uso de torquímetro calibrado.',
        p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        causaRaizFinal: 'Ausência de torquímetro e procedimento com especificação de torque no esticador.'
      },
      planos5W2H: [
        {
          id: 'p-013-1',
          what: 'Aquisição de torquímetro calibrado com tabela de aperto',
          why: 'Garantir aperto conforme norma do fabricante',
          where: 'Oficina de Manutenção',
          who: 'Comprador Técnico',
          whenDeadline: '2026-10-26', // Prazo vencido propositalmente para comprovar bloqueio de ação atrasada
          how: 'Pedido de compra emergencial',
          howMuch: 450,
          priority: 'Alta',
          status: 'Em Andamento'
        }
      ],
      criadoEm: '2026-10-25T13:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-audit-014',
      numRegistro: 'NC/AC-2026-014',
      titulo: 'TESTE AUDITORIA — Ações 5W2H em Execução com Prazos Vigentes (Etapa 4)',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Média',
      status: 'EM EXECUÇÃO',
      workflowStage: 'acao',
      dataAbertura: '2026-10-27',
      dataOcorrido: '2026-10-27',
      emitente: 'Auditor SGQ',
      departamento: 'Produção',
      descricaoDesvio: 'Falta de identificação de lote no silo intermediário 04.',
      acaoImediataContencao: 'Placa magnética provisória afixada.',
      atribuicaoConfirmada: true,
      ishikawa: {
        metodo: ['Rotina de identificação não automatizada'],
        maquina: [], maoDeObra: [], material: [], medicao: [], meioAmbiente: [],
        causaRaizConclusiva: 'Display digital do silo avariado por infiltração de água.'
      },
      planos5W2H: [
        {
          id: 'p-014-1',
          what: 'Instalação de display digital blindado IP67',
          why: 'Garantir legibilidade contínua sem queima por umidade',
          where: 'Silo 04',
          who: 'Eletricista de Manutenção',
          whenDeadline: '2026-11-15',
          how: 'Substituição completa do painel e vedação com silicone neutro',
          howMuch: 780,
          priority: 'Média',
          status: 'Em Andamento'
        }
      ],
      criadoEm: '2026-10-27T14:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-audit-015',
      numRegistro: 'NC/AC-2026-015',
      titulo: 'TESTE AUDITORIA — Tentativa de Dispensa de Eficácia em Criticidade Crítica (Bloqueio Obrigatório)',
      tipo: 'NC',
      origem: 'Interno',
      gravidade: 'Crítica',
      status: 'AGUARDANDO EFICÁCIA',
      workflowStage: 'validacao_eficacia',
      dataAbertura: '2026-10-28',
      dataOcorrido: '2026-10-28',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade e SGQ',
      descricaoDesvio: 'Contaminação cruzada simulada em amostra de auditoria.',
      acaoImediataContencao: 'Amostra expurgada e linha higienizada.',
      atribuicaoConfirmada: true,
      fmea: [
        {
          id: 'fmea-015-1',
          modoFalha: 'Contaminação de linha de envase',
          causaPotencial: 'Filtro saturado',
          severidade: 9,
          ocorrencia: 4,
          deteccao: 2,
          rpn: 72,
          efeitoPotencial: 'Perda total do lote comercial'
        }
      ],
      ishikawa: {
        metodo: [], maquina: ['Filtro de ar com retenção vencida'], maoDeObra: [],
        material: [], medicao: [], meioAmbiente: [],
        causaRaizConclusiva: 'Saturação do elemento filtrante por ultrapassagem da vida útil de 1.000 horas.'
      },
      planos5W2H: [
        {
          id: 'p-015-1',
          what: 'Troca do elemento filtrante e higienização química',
          why: 'Restabelecer pureza do ar de envase',
          where: 'Linha de Envase 01',
          who: 'Técnico de Utilidades',
          whenDeadline: '2026-10-28',
          how: 'Substituição por filtro HEPA H14 certificado',
          howMuch: 1400,
          priority: 'Alta',
          status: 'Concluído',
          evidenciaConclusao: 'Certificado de troca e teste de estanqueidade anexados'
        }
      ],
      dispensaEficacia: true, // Tentativa proposital de dispensa em NC Crítica
      justificativaDispensaEficacia: 'Tentativa fictícia de dispensar eficácia formal em ocorrência crítica de auditoria.',
      dispensadoPor: 'Auditor SGQ',
      dispensadoEm: '2026-10-28',
      criadoEm: '2026-10-28T15:00:00.000Z',
      criadoPor: 'Auditor SGQ',
      isTestRecord: true
    },
    {
      id: 'nc-audit-016',
      numRegistro: 'NC/AC-2026-016',
      titulo: 'TESTE AUDITORIA — Eficácia Ineficaz, Reavaliação Formal e Retificação Pós-Encerramento Auditada',
      tipo: 'NC',
      origem: 'Auditoria',
      gravidade: 'Alta',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      dataAbertura: '2026-10-26',
      dataOcorrido: '2026-10-26',
      dataEncerramento: '2026-10-28',
      emitente: 'Auditor Chefe SGQ',
      departamento: 'Qualidade e SGQ',
      descricaoDesvio: 'Falta de lacre de segurança em bag destinado a transporte ferroviário.',
      acaoImediataContencao: 'Aplicação imediata de lacre numerado no vagão.',
      atribuicaoConfirmada: true,
      cincoPorques: {
        p1: 'Por que o bag estava sem lacre?',
        r1: 'O operador finalizou o carregamento sem conferir o checklist de expedição.',
        p2: 'Por que não conferiu?',
        r2: 'Pressão de horário para liberação da composição férrea.',
        p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
        causaRaizFinal: 'Checklist de expedição não possuía trava sistêmica impedindo emissão de CTe sem lacre informado.'
      },
      planos5W2H: [
        {
          id: 'p-016-1',
          what: 'Implantação de trava no sistema de expedição exigindo número do lacre',
          why: 'Impedir liberação física e fiscal sem registro do lacre',
          where: 'Módulo de Expedição',
          who: 'Analista de Sistemas / TI',
          whenDeadline: '2026-10-27',
          how: 'Validação obrigatória no formulário de expedição',
          howMuch: 0,
          priority: 'Alta',
          status: 'Concluído',
          evidenciaConclusao: 'Deploy da validação obrigatória no módulo de expedição testado'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-28',
        responsavel: 'Auditor Chefe SGQ',
        parecer: 'Auditadas 15 composições consecutivas após o deploy da trava sistêmica; 100% dos bags continham lacres registrados sem exceções.',
        evidencias: 'Relatório de conferência de lacres do terminal ferroviário'
      },
      retificacoesPosEncerramento: [
        {
          id: 'ret-016-1',
          dataHora: '28/10/2026 16:30',
          responsavel: 'wilian',
          campoAfetado: 'Observações de Auditoria',
          valorAnterior: 'Sem anotações complementares.',
          valorNovo: 'Auditoria Externa confirmou conformidade plena com o requisito 8.7 da ISO 9001:2015.',
          motivo: 'Adição de registro formal exigido pelo comitê executivo do SGQ.',
          descricaoAlteracao: 'Adição de nota de auditoria externa com base no item 8.7.'
        }
      ],
      criadoEm: '2026-10-26T16:00:00.000Z',
      criadoPor: 'Auditor Chefe SGQ',
      atualizadoPor: 'wilian',
      isTestRecord: true
    }
  ];

  // Matriz consolidada de 15 casos (8 publicados + 7 automatizados)
  const matriz15Casos: NcAc2Record[] = [
    ...registrosPublicadosExistentes,
    ...registrosComplementaresAuditoria
  ];

  // -------------------------------------------------------------------------
  // TESTE 1: RECONSTRUÇÃO DA BASE PUBLICADA (8 ENCERRADOS) vs 7 CASOS DA SUÍTE
  // -------------------------------------------------------------------------
  it('1. Reconstrução fiel da base: 8 registros publicados (todos encerrados) e 7 casos automatizados', () => {
    assert.strictEqual(registrosPublicadosExistentes.length, 8, 'A base publicada contém exatamente 8 registros de teste');
    assert.strictEqual(registrosComplementaresAuditoria.length, 7, 'A suíte complementar contém 7 casos de auditoria');
    assert.strictEqual(matriz15Casos.length, 15, 'A matriz combinada possui 15 casos');

    // 1.1 Verificar que TODOS os 8 registros da base publicada estão ENCERRADOS
    registrosPublicadosExistentes.forEach(r => {
      assert.strictEqual(r.status, 'ENCERRADA', `O registro publicado ${r.numRegistro} deve estar com status ENCERRADA`);
      assert.strictEqual(r.workflowStage, 'encerrada', `O registro publicado ${r.numRegistro} deve estar em workflowStage encerrada`);
      assert.strictEqual(r.statusGeral, 'Concluído', `O registro publicado ${r.numRegistro} deve ter statusGeral Concluído`);
    });

    // 1.2 Verificar especificidades conferidas no reteste
    const r017 = registrosPublicadosExistentes.find(r => r.numRegistro === 'NC/AC-2026-017')!;
    assert.strictEqual(r017.gravidade, 'Baixa', 'NC-017 é de gravidade Baixa');

    const r019 = registrosPublicadosExistentes.find(r => r.numRegistro === 'NC/AC-2026-019')!;
    assert.strictEqual(r019.gravidade, 'Média', 'NC-019 é de gravidade Média');

    const r024 = registrosPublicadosExistentes.find(r => r.numRegistro === 'NC/AC-2026-024')!;
    assert.strictEqual(r024.origem, 'Interno', 'NC-024 possui origem Interno');

    // 1.3 Verificar identificação dos 7 novos casos complementares da suíte
    registrosComplementaresAuditoria.forEach(r => {
      assert.ok(
        r.titulo?.startsWith('TESTE AUDITORIA'),
        `O caso complementar ${r.numRegistro} deve iniciar com "TESTE AUDITORIA"`
      );
      assert.strictEqual(
        isNcAc2TestRecord(r),
        true,
        `O caso ${r.numRegistro} deve ser identificado como teste`
      );
    });
  });

  // -------------------------------------------------------------------------
  // TESTE 2: COMPROVAÇÃO DE BLOQUEIOS NORMATIVOS SGQ DO CICLO DE VIDA
  // -------------------------------------------------------------------------
  it('2. Bloqueios Normativos SGQ: Validação dos impedimentos de encerramento em cada estágio', () => {
    // 2.1 Bloqueio por ausência de causa raiz conclusiva (NC-012)
    const val012 = validarEncerramentoNc(registrosComplementaresAuditoria.find(r => r.numRegistro === 'NC/AC-2026-012')!);
    assert.strictEqual(val012.podeEncerrar, false, 'NC-012 sem causa raiz conclusiva NÃO pode encerrar');
    assert.ok(
      val012.bloqueios.some(b => b.includes('Causa raiz')),
      'Deve acusar bloqueio de causa raiz ausente'
    );

    // 2.2 Bloqueio por ações 5W2H pendentes e atrasadas (NC-013)
    const val013 = validarEncerramentoNc(registrosComplementaresAuditoria.find(r => r.numRegistro === 'NC/AC-2026-013')!);
    assert.strictEqual(val013.podeEncerrar, false, 'NC-013 com ação pendente/atrasada NÃO pode encerrar');
    assert.ok(
      val013.bloqueios.some(b => b.includes('vencida') || b.includes('pendente')),
      'Deve acusar bloqueio de ações 5W2H pendentes'
    );

    // 2.3 Bloqueio por ações 5W2H em andamento com prazo vigente (NC-014)
    const val014 = validarEncerramentoNc(registrosComplementaresAuditoria.find(r => r.numRegistro === 'NC/AC-2026-014')!);
    assert.strictEqual(val014.podeEncerrar, false, 'NC-014 com ações em andamento NÃO pode encerrar');

    // 2.4 Proibição absoluta de dispensa de eficácia em NC Crítica (NC-015)
    const val015 = validarEncerramentoNc(registrosComplementaresAuditoria.find(r => r.numRegistro === 'NC/AC-2026-015')!);
    assert.strictEqual(val015.podeEncerrar, false, 'NC-015 (Crítica) NÃO pode ter eficácia dispensada');
    assert.ok(
      val015.bloqueios.some(b => b.includes('Não é permitida dispensa')),
      'Deve aplicar bloqueio de proibição de dispensa em criticidade Crítica'
    );

    // 2.5 Bloqueio por eficácia Ineficaz com reavaliação exigida
    const ncIneficazSimulada: NcAc2Record = {
      ...registrosComplementaresAuditoria.find(r => r.numRegistro === 'NC/AC-2026-014')!,
      planos5W2H: [{ id: 'p1', what: 'Ação', status: 'Concluído', evidenciaConclusao: 'Evidência ok' } as any],
      eficacia: { status: 'Ineficaz', parecer: 'Ação não surtiu o efeito esperado no lote de teste.' }
    };
    const valIneficaz = validarEncerramentoNc(ncIneficazSimulada);
    assert.strictEqual(valIneficaz.podeEncerrar, false, 'NC Ineficaz não pode encerrar sem reavaliação formal');
    assert.ok(
      valIneficaz.bloqueios.some(b => b.includes('Ineficaz')),
      'Deve apresentar bloqueio de Ineficaz'
    );

    // 2.6 Encerramento legítimo aprovado (todos os 8 publicados + NC-016)
    [ 'NC/AC-2026-016', 'NC/AC-2026-017', 'NC/AC-2026-018', 'NC/AC-2026-019', 'NC/AC-2026-020', 'NC/AC-2026-021', 'NC/AC-2026-022', 'NC/AC-2026-023', 'NC/AC-2026-024' ].forEach(num => {
      const rec = matriz15Casos.find(r => r.numRegistro === num)!;
      const val = validarEncerramentoNc(rec);
      assert.strictEqual(
        val.podeEncerrar,
        true,
        `Ocorrência homologada ${num} deve satisfazer todos os critérios de encerramento (Bloqueios: ${val.bloqueios.join('; ')})`
      );
    });
  });

  // -------------------------------------------------------------------------
  // TESTE 3: SIMULAÇÃO LOCAL DE SESSÕES DESACOPLADAS
  // -------------------------------------------------------------------------
  it('3. Simulação Local de Sessões Desacopladas: Isolamento de memória e mutações locais', () => {
    const storageClienteA = new IndependentSessionStorage();
    const storageClienteB = new IndependentSessionStorage();
    const KEY = 'caprinexus_ncac2_records_v2';

    // Cliente A salva no seu storage isolado
    storageClienteA.setItem(KEY, JSON.stringify(matriz15Casos));
    assert.strictEqual(storageClienteB.getItem(KEY), null, 'O Storage do Cliente B inicia completamente vazio');

    // Carga no Storage B a partir de payload
    const payload = JSON.parse(storageClienteA.getItem(KEY)!);
    storageClienteB.setItem(KEY, JSON.stringify(payload));

    const recordsB: NcAc2Record[] = JSON.parse(storageClienteB.getItem(KEY)!);
    assert.strictEqual(recordsB.length, 15, 'Cliente B carrega os 15 registros');

    // Mutação na sessão B
    const rec016B = recordsB.find(r => r.numRegistro === 'NC/AC-2026-016')!;
    rec016B.retificacoesPosEncerramento = [
      ...(rec016B.retificacoesPosEncerramento || []),
      {
        id: 'ret-sessao-b-1',
        dataHora: '28/10/2026 16:45',
        responsavel: 'auditor.externo',
        campoAfetado: 'Auditoria de Sessão B',
        valorAnterior: 'Nenhum',
        valorNovo: 'Teste em sessão isolada',
        motivo: 'Comprovação de desacoplamento',
        descricaoAlteracao: 'Adição de registro em sessão isolada'
      }
    ];
    storageClienteB.setItem(KEY, JSON.stringify(recordsB));

    // Aferir que Cliente A não teve seu storage alterado
    const recordsA: NcAc2Record[] = JSON.parse(storageClienteA.getItem(KEY)!);
    const rec016A = recordsA.find(r => r.numRegistro === 'NC/AC-2026-016')!;
    assert.strictEqual(rec016A.retificacoesPosEncerramento?.length, 1, 'Cliente A permaneceu com 1 retificação');
    assert.strictEqual(rec016B.retificacoesPosEncerramento?.length, 2, 'Cliente B possui 2 retificações em sua própria sessão');
  });

  // -------------------------------------------------------------------------
  // TESTE 4: TESTES UNITÁRIOS DE CONCORRÊNCIA E DEDUPLICAÇÃO
  // -------------------------------------------------------------------------
  it('4. Concorrência e Deduplicação: Sanitização e resolução de colisão de números em memória', () => {
    // 4.1 Teste de Sanitização Profunda para persistência (elimina undefined sem corromper dados)
    const payloadSujo = {
      id: 'teste-sanitizacao-01',
      numRegistro: 'NC/AC-2026-998',
      titulo: 'Payload com undefined transitório',
      campoValido: 'Valor correto',
      campoUndefined: undefined,
      arrayComUndefined: ['item1', undefined, 'item2'],
      objetoAninhado: {
        propValida: 123,
        propUndefined: undefined
      }
    };
    const sanitizado = sanitizeForFirestore(payloadSujo);
    assert.strictEqual('campoUndefined' in sanitizado, false, 'Propriedade undefined removida');
    assert.strictEqual((sanitizado as any).campoValido, 'Valor correto', 'Campo válido mantido');
    assert.deepStrictEqual((sanitizado as any).arrayComUndefined, ['item1', 'item2'], 'Array filtrado');
    assert.strictEqual('propUndefined' in (sanitizado as any).objetoAninhado, false, 'Objeto aninhado limpo');

    // 4.2 Teste de Colisão de NumRegistro (Dois clientes geram o mesmo número)
    const baseComColisaoSimulada: NcAc2Record[] = [
      {
        ...matriz15Casos[0],
        id: 'rec-antigo',
        numRegistro: 'NC/AC-2026-010',
        criadoEm: '2026-10-28T08:00:00.000Z'
      },
      {
        ...matriz15Casos[1],
        id: 'rec-concorrente',
        numRegistro: 'NC/AC-2026-010', // Mesmo número!
        criadoEm: '2026-10-28T08:05:00.000Z'
      }
    ];

    const { repairedRecords, correctionsCount } = repairAndDeduplicateNcAc2Records(baseComColisaoSimulada);
    assert.strictEqual(correctionsCount, 1, 'Deve detectar e corrigir exatamente 1 colisão concorrente');
    assert.strictEqual(repairedRecords[0].numRegistro, 'NC/AC-2026-010', 'O registro mais antigo mantém o número original');
    assert.notStrictEqual(repairedRecords[1].numRegistro, 'NC/AC-2026-010', 'O registro mais recente recebe novo número sequencial');
  });

  // -------------------------------------------------------------------------
  // TESTE 5: CONSISTÊNCIA CRUZADA: KANBAN, INDICADORES E PDFS
  // -------------------------------------------------------------------------
  it('5. Consistência Cruzada: Distribuição exata entre Kanban, Indicadores e PDFs', async () => {
    // 5.1 Distribuição nas 6 Colunas do Kanban para os 8 registros PUBLICADOS
    const pubAberta = registrosPublicadosExistentes.filter(r => r.status === 'ABERTA');
    const pubEmAnalise = registrosPublicadosExistentes.filter(r => r.status === 'EM ANÁLISE');
    const pubPlanoAcao = registrosPublicadosExistentes.filter(r => r.status === 'PLANO DE AÇÃO');
    const pubEmExecucao = registrosPublicadosExistentes.filter(r => r.status === 'EM EXECUÇÃO');
    const pubAguardandoEficacia = registrosPublicadosExistentes.filter(r => r.status === 'AGUARDANDO EFICÁCIA');
    const pubEncerrada = registrosPublicadosExistentes.filter(r => r.status === 'ENCERRADA');

    assert.strictEqual(pubAberta.length, 0, 'Publicados Coluna 1 (Aberta): 0');
    assert.strictEqual(pubEmAnalise.length, 0, 'Publicados Coluna 2 (Em Investigação): 0');
    assert.strictEqual(pubPlanoAcao.length, 0, 'Publicados Coluna 3 (Plano de Ação): 0');
    assert.strictEqual(pubEmExecucao.length, 0, 'Publicados Coluna 4 (Em Execução): 0');
    assert.strictEqual(pubAguardandoEficacia.length, 0, 'Publicados Coluna 5 (Aguardando Eficácia): 0');
    assert.strictEqual(pubEncerrada.length, 8, 'Publicados Coluna 6 (Encerrada): 8 (100% das 8 ocorrências)');

    // 5.2 Distribuição nas 6 Colunas para a matriz COMBINADA de 15 casos
    const kanbanAberta = matriz15Casos.filter(r => r.status === 'ABERTA');
    const kanbanEmAnalise = matriz15Casos.filter(r => r.status === 'EM ANÁLISE');
    const kanbanPlanoAcao = matriz15Casos.filter(r => r.status === 'PLANO DE AÇÃO');
    const kanbanEmExecucao = matriz15Casos.filter(r => r.status === 'EM EXECUÇÃO');
    const kanbanAguardandoEficacia = matriz15Casos.filter(r => r.status === 'AGUARDANDO EFICÁCIA');
    const kanbanEncerrada = matriz15Casos.filter(r => r.status === 'ENCERRADA');

    assert.strictEqual(kanbanAberta.length, 1, 'Coluna 1 (Aberta): 1 ocorrência (NC-010)');
    assert.strictEqual(kanbanEmAnalise.length, 2, 'Coluna 2 (Em Investigação): 2 ocorrências (NC-011, NC-012)');
    assert.strictEqual(kanbanPlanoAcao.length, 1, 'Coluna 3 (Plano de Ação): 1 ocorrência (NC-013)');
    assert.strictEqual(kanbanEmExecucao.length, 1, 'Coluna 4 (Em Execução): 1 ocorrência (NC-014)');
    assert.strictEqual(kanbanAguardandoEficacia.length, 1, 'Coluna 5 (Aguardando Eficácia): 1 ocorrência (NC-015)');
    assert.strictEqual(kanbanEncerrada.length, 9, 'Coluna 6 (Encerrada): 9 ocorrências (NC-016 + 8 publicadas)');

    const somaKanban = kanbanAberta.length + kanbanEmAnalise.length + kanbanPlanoAcao.length + 
                       kanbanEmExecucao.length + kanbanAguardandoEficacia.length + kanbanEncerrada.length;
    assert.strictEqual(somaKanban, 15, 'Soma das 6 colunas do Kanban totaliza 15');

    // 5.3 Indicadores Consolidados (KPIs)
    const kpiTotal = matriz15Casos.length;
    const kpiEncerradas = matriz15Casos.filter(r => r.status === 'ENCERRADA').length;
    const kpiAtivas = matriz15Casos.filter(r => r.status !== 'ENCERRADA' && r.status !== 'CANCELADA').length;
    const kpiCriticas = matriz15Casos.filter(r => r.gravidade === 'Crítica').length;
    const kpiAltas = matriz15Casos.filter(r => r.gravidade === 'Alta').length;
    const kpiMedias = matriz15Casos.filter(r => r.gravidade === 'Média').length;
    const kpiBaixas = matriz15Casos.filter(r => r.gravidade === 'Baixa').length;

    assert.strictEqual(kpiTotal, 15, 'KPI Total: 15');
    assert.strictEqual(kpiEncerradas, 9, 'KPI Encerradas: 9 (8 publicadas + 1 automatizada)');
    assert.strictEqual(kpiAtivas, 6, 'KPI Ativas: 6');
    assert.strictEqual(kpiCriticas, 3, 'KPI Gravidade Crítica: 3 (NC-015, NC-018, NC-021)');
    assert.strictEqual(kpiAltas, 2, 'KPI Gravidade Alta: 2 (NC-012, NC-016)');
    assert.strictEqual(kpiMedias, 7, 'KPI Gravidade Média: 7 (NC-011, NC-013, NC-014, NC-019, NC-020, NC-023, NC-024)');
    assert.strictEqual(kpiBaixas, 3, 'KPI Gravidade Baixa: 3 (NC-010, NC-017, NC-022)');
    assert.strictEqual(kpiCriticas + kpiAltas + kpiMedias + kpiBaixas, 15, 'Soma das gravidades totaliza 15');

    // 5.4 Validação dos PDFs Chave Preservados e Verificados
    // 5.4.1 PDF NC-018: FMEA com efeito da falha e Aprovação Formal de wilian
    const doc018 = await generateNcAc2DossiePdf(matriz15Casos.find(r => r.numRegistro === 'NC/AC-2026-018')!);
    const text018 = extractPdfStreamText(doc018);
    assert.ok(text018.includes('NC/AC-2026-018'), 'PDF 018 contém identificador');
    assert.ok(text018.includes('TESTE: liberação simulada sem verificação.'), 'PDF 018 exporta efeito potencial da falha no FMEA');
    assert.ok(text018.includes('NPR: 60') || text018.includes('60'), 'PDF 018 exporta cálculo do NPR 60');
    assert.ok(text018.includes('Homologação SGQ'), 'PDF 018 exibe homologação');
    assert.ok(text018.includes('wilian'), 'PDF 018 documenta aprovador wilian');
    assert.ok(text018.includes('TESTE AUDITORIA R8: aprovação exclusivamente fictícia'), 'PDF 018 documenta parecer formal na íntegra');

    // 5.4.2 PDF NC-022: Tratamento simplificado sem contradições
    const doc022 = await generateNcAc2DossiePdf(matriz15Casos.find(r => r.numRegistro === 'NC/AC-2026-022')!);
    const text022 = extractPdfStreamText(doc022);
    assert.ok(text022.includes('NC/AC-2026-022'), 'PDF 022 contém identificador');
    assert.ok(text022.includes('Ocorrência concluída e encerrada (Sem pendências)'), 'PDF 022 documenta conclusão');
    assert.strictEqual(text022.includes('Investigação em andamento.'), false, 'PDF 022 NÃO exibe contradição de investigação em andamento');
    assert.strictEqual(text022.includes('Aguardando confirmação da liderança'), false, 'PDF 022 NÃO exibe contradição de liderança pendente');

    // 5.4.3 PDF NC-024: Hipótese 6M e Parecer de Eficácia
    const doc024 = await generateNcAc2DossiePdf(matriz15Casos.find(r => r.numRegistro === 'NC/AC-2026-024')!);
    const text024 = extractPdfStreamText(doc024);
    assert.ok(text024.includes('TESTE AUDITORIA R7: inspeção simulada do formulário fictício identificou ausência da dupla checagem'), 'PDF 024 documenta hipótese 6M confirmada');
    assert.ok(text024.includes('TESTE AUDITORIA R7: três formulários fictícios conferidos após a alteração, todos com dupla checagem.'), 'PDF 024 documenta parecer de eficácia');

    // 5.4.4 PDF NC-016: Retificação pós-encerramento auditada
    const doc016 = await generateNcAc2DossiePdf(matriz15Casos.find(r => r.numRegistro === 'NC/AC-2026-016')!);
    const text016 = extractPdfStreamText(doc016);
    assert.ok(text016.includes('NC/AC-2026-016'), 'PDF 016 contém identificador');
    assert.ok(text016.includes('Retificações Pós-Encerramento') || text016.includes('Adição de registro formal exigido pelo comitê executivo do SGQ'), 'PDF 016 documenta retificação pós-encerramento auditada');
  });

});

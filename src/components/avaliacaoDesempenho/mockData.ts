import { 
  AvaliacaoDesempenhoItem, 
  MetaOperacionalItem, 
  CompetenciaItem, 
  CargoOperacional, 
  DesempenhoClassificacao 
} from '../../types';

// Matriz de Metas e Competências Padrão por Cargo Operacional
export const CARGO_TEMPLATE_MAP: Record<CargoOperacional, {
  setorPadrao: string;
  metas: Omit<MetaOperacionalItem, 'id' | 'realizado' | 'atingimentoPercent' | 'pontuacaoCalculada'>[];
  competencias: Omit<CompetenciaItem, 'id' | 'nota'>[];
}> = {
  'Empilhadeirista': {
    setorPadrao: 'Operações / Armazém',
    metas: [
      {
        descricao: 'Produtividade de Movimentação e Estivagem',
        meta: 24,
        unidade: 'mov/h',
        peso: 8
      },
      {
        descricao: 'Conformidade de Check-list Diário da Empilhadeira (F_052)',
        meta: 100,
        unidade: '%',
        peso: 10
      },
      {
        descricao: 'Eficiência no Consumo e Troca Segura de GLP / Bateria',
        meta: 95,
        unidade: '%',
        peso: 7
      },
      {
        descricao: 'Índice de Zero Avarias em Sacas de Café e Pallets',
        meta: 100,
        unidade: '%',
        peso: 10
      }
    ],
    competencias: [
      {
        nome: 'Segurança Operacional e Direção Defensiva',
        categoria: 'Segurança e Zelo',
        descricao: 'Cumprimento de limites de velocidade, uso de cinto/EPIs e respeito aos pedestres nas ruas de circulação.',
        peso: 10
      },
      {
        nome: 'Cuidado e Zelo com o Ativo (Empilhadeira)',
        categoria: 'Segurança e Zelo',
        descricao: 'Limpeza do equipamento, reporte imediato de anomalias e condução sem trancos mecânicos.',
        peso: 9
      },
      {
        nome: 'Atenção Concentrada e Precisão no Alinhamento',
        categoria: 'Técnica',
        descricao: 'Estivagem reta em conformidade com o padrão do armazém, sem risco de desabamento.',
        peso: 8
      },
      {
        nome: 'Assiduidade, Pontualidade e Trabalho em Equipe',
        categoria: 'Comportamental',
        descricao: 'Presença regular, pontualidade no início do turno e apoio aos conferentes e colegas.',
        peso: 8
      }
    ]
  },

  'Operador de Armazém': {
    setorPadrao: 'Operações / Armazém',
    metas: [
      {
        descricao: 'Produtividade na Linha de Ensaque e Costura de Sacas',
        meta: 110,
        unidade: 'sc/h',
        peso: 8
      },
      {
        descricao: 'Conformidade de Amostragem e Separação de Lotes',
        meta: 99,
        unidade: '%',
        peso: 10
      },
      {
        descricao: 'Organização das Ruas de Café (LAG) e Padrão 5S',
        meta: 95,
        unidade: '%',
        peso: 8
      },
      {
        descricao: 'Controle de Desperdício e Rompimento de Sacaria',
        meta: 99.5,
        unidade: '%',
        peso: 9
      }
    ],
    competencias: [
      {
        nome: 'Disciplina e Cumprimento de Padrões Operacionais',
        categoria: 'Técnica',
        descricao: 'Costura correta, pesagem fidedigna e identificação legível das sacas de café.',
        peso: 9
      },
      {
        nome: 'Uso Rigoroso de EPIs e Ergonomia',
        categoria: 'Segurança e Zelo',
        descricao: 'Postura correta no levantamento de peso e uso de bota, luva e protetor auricular.',
        peso: 9
      },
      {
        nome: 'Agilidade e Ritmo de Trabalho no Rebenefício',
        categoria: 'Técnica',
        descricao: 'Capacidade de acompanhar o ritmo contínuo das máquinas sem gerar gargalos.',
        peso: 8
      },
      {
        nome: 'Cooperação e Disposição para Aprender',
        categoria: 'Comportamental',
        descricao: 'Boa convivência com a equipe de turno e flexibilidade para apoiar outros postos.',
        peso: 8
      }
    ]
  },

  'Conferente': {
    setorPadrao: 'Logística / Expedição',
    metas: [
      {
        descricao: 'Acuracidade na Conferência de Entrada e Saída de Sacas',
        meta: 100,
        unidade: '%',
        peso: 10
      },
      {
        descricao: 'Tempo Médio de Liberação de Caminhão no Pátio',
        meta: 45,
        unidade: 'min',
        peso: 8
      },
      {
        descricao: 'Rastreabilidade de Lotes e Guia de Movimentação',
        meta: 100,
        unidade: '%',
        peso: 9
      },
      {
        descricao: 'Zero Erros de Registro em Boletim ou Sistema',
        meta: 100,
        unidade: '%',
        peso: 9
      }
    ],
    competencias: [
      {
        nome: 'Atenção aos Detalhes e Conferência Cega',
        categoria: 'Técnica',
        descricao: 'Contagem precisa de sacaria, inspeção de umidade e qualidade física aparente.',
        peso: 10
      },
      {
        nome: 'Comunicação e Alinhamento com Motoristas',
        categoria: 'Comportamental',
        descricao: 'Cordialidade e clareza nas instruções de carga/descarga no armazém.',
        peso: 8
      },
      {
        nome: 'Domínio das Rotinas do CAPRI NEXUS e Documentação',
        categoria: 'Técnica',
        descricao: 'Lançamento rápido e sem pendências no sistema.',
        peso: 9
      },
      {
        nome: 'Liderança de Pista e Senso de Urgência',
        categoria: 'Comportamental',
        descricao: 'Orientação proativa da equipe de movimentadores terceirizados.',
        peso: 8
      }
    ]
  },

  'Mecânico / Manutenção': {
    setorPadrao: 'Manutenção e Engenharia',
    metas: [
      {
        descricao: 'Cumprimento do Cronograma Preventivo de Máquinas',
        meta: 95,
        unidade: '%',
        peso: 10
      },
      {
        descricao: 'Tempo Médio de Atendimento de O.S Corretiva (MTTR)',
        meta: 2.5,
        unidade: 'horas',
        peso: 9
      },
      {
        descricao: 'Índice de Retrabalho Técnico (Zero Falha Repetida)',
        meta: 98,
        unidade: '%',
        peso: 9
      },
      {
        descricao: 'Organização e Ferramental da Oficina Mecânica (5S)',
        meta: 95,
        unidade: '%',
        peso: 7
      }
    ],
    competencias: [
      {
        nome: 'Capacidade Diagnóstica e Resolução de Problemas',
        categoria: 'Técnica',
        descricao: 'Identificação assertiva da causa-raiz de falhas em esteiras, silos e compressores.',
        peso: 10
      },
      {
        nome: 'Segurança em Máquinas e Intervenções (NR-12)',
        categoria: 'Segurança e Zelo',
        descricao: 'Bloqueio mecânico (LOTO), uso de travas e proteções obrigatórias.',
        peso: 10
      },
      {
        nome: 'Zelo por Peças Sobressalentes e Almoxarifado',
        categoria: 'Segurança e Zelo',
        descricao: 'Correto apontamento de requisição e devolução de ferramentas.',
        peso: 8
      },
      {
        nome: 'Proatividade e Comunicação com Operadores',
        categoria: 'Comportamental',
        descricao: 'Escuta atenta das reclamações operacionais e feedback pós-reparo.',
        peso: 8
      }
    ]
  },

  'Eletricista de Manutenção': {
    setorPadrao: 'Manutenção e Engenharia',
    metas: [
      {
        descricao: 'Disponibilidade Operacional dos Painéis e Automação',
        meta: 98,
        unidade: '%',
        peso: 10
      },
      {
        descricao: 'Cumprimento de Inspeções Termográficas e Quadros',
        meta: 100,
        unidade: '%',
        peso: 9
      },
      {
        descricao: 'Tempo de Resposta para Chamados Elétricos de Parada',
        meta: 20,
        unidade: 'min',
        peso: 9
      },
      {
        descricao: 'Conformidade de Prontuário de Instalações Elétricas',
        meta: 95,
        unidade: '%',
        peso: 8
      }
    ],
    competencias: [
      {
        nome: 'Segurança Elétrica Rigorosa (NR-10 e SEP)',
        categoria: 'Segurança e Zelo',
        descricao: 'Desenergização segura, uso de EPIs dielétricos e teste de ausência de tensão.',
        peso: 10
      },
      {
        nome: 'Leitura de Diagramas Elétricos e PLC',
        categoria: 'Técnica',
        descricao: 'Interpretação rápida de esquemas elétricos e lógica de comando.',
        peso: 9
      },
      {
        nome: 'Eficiência Energética e Conservação',
        categoria: 'Técnica',
        descricao: 'Ajustes para evitar aquecimento excessivo e consumo fora do padrão.',
        peso: 8
      },
      {
        nome: 'Comprometimento com Prazos e Confiabilidade',
        categoria: 'Comportamental',
        descricao: 'Postura preventiva para evitar paradas não programadas no turno.',
        peso: 8
      }
    ]
  },

  'Operações Gerais': {
    setorPadrao: 'Operações Gerais',
    metas: [
      {
        descricao: 'Atingimento das Metas Operacionais do Setor',
        meta: 95,
        unidade: '%',
        peso: 9
      },
      {
        descricao: 'Assiduidade e Pontualidade no Mês',
        meta: 98,
        unidade: '%',
        peso: 9
      },
      {
        descricao: 'Participação em Treinamentos e Diálogos de Segurança (DDS)',
        meta: 100,
        unidade: '%',
        peso: 8
      },
      {
        descricao: 'Organização do Posto e Descarte Seletivo (5S)',
        meta: 95,
        unidade: '%',
        peso: 8
      }
    ],
    competencias: [
      {
        nome: 'Trabalho em Equipe e Clima Organizacional',
        categoria: 'Comportamental',
        descricao: 'Relacionamento positivo, respeito e cooperação mútua.',
        peso: 9
      },
      {
        nome: 'Comprometimento e Responsabilidade',
        categoria: 'Comportamental',
        descricao: 'Cumprimento de acordos e zelo pelo patrimônio da empresa.',
        peso: 9
      },
      {
        nome: 'Atenção às Normas de Segurança e Saúde',
        categoria: 'Segurança e Zelo',
        descricao: 'Uso correto de EPIs e atenção a alertas de risco.',
        peso: 9
      },
      {
        nome: 'Iniciativa e Proatividade',
        categoria: 'Comportamental',
        descricao: 'Disposição para propor melhorias e resolver pendências do dia a dia.',
        peso: 8
      }
    ]
  }
};

// Algoritmo de Cálculo Consolidado
export const calculateAtingimentoPercent = (meta: number, realizado: number, unidade: string): number => {
  if (meta <= 0) return 100;
  
  // Para metas onde MENOR é melhor (ex: tempo em horas, minutos, taxa de erro)
  if (unidade === 'horas' || unidade === 'min' || unidade === 'h') {
    if (realizado <= meta) {
      return 100 + Math.min(20, Math.round(((meta - realizado) / meta) * 50));
    } else {
      const drop = ((realizado - meta) / meta) * 100;
      return Math.max(0, Math.round(100 - drop));
    }
  }

  // Para metas padrão onde MAIOR é melhor
  const ratio = (realizado / meta) * 100;
  return Math.min(120, Math.round(ratio)); // Limite de até 120% de superação
};

export const calculateScores = (
  metas: MetaOperacionalItem[],
  competencias: CompetenciaItem[]
): {
  notaMetas: number;
  notaCompetencias: number;
  notaFinal: number;
  classificacao: DesempenhoClassificacao;
} => {
  // 1. Cálculo das Metas Ponderadas
  let somaPesosMetas = 0;
  let somaPonderadaMetas = 0;

  metas.forEach(m => {
    const peso = m.peso || 1;
    somaPesosMetas += peso;
    somaPonderadaMetas += m.atingimentoPercent * peso;
  });

  const notaMetas = somaPesosMetas > 0 ? Math.round(somaPonderadaMetas / somaPesosMetas) : 0;

  // 2. Cálculo das Competências (nota de 1 a 5 convertida para 0 a 100)
  let somaPesosComp = 0;
  let somaPonderadaComp = 0;

  competencias.forEach(c => {
    const peso = c.peso || 1;
    somaPesosComp += peso;
    const notaEmPercent = (c.nota / 5) * 100;
    somaPonderadaComp += notaEmPercent * peso;
  });

  const notaCompetencias = somaPesosComp > 0 ? Math.round(somaPonderadaComp / somaPesosComp) : 0;

  // 3. Nota Final (50% Metas + 50% Competências)
  const notaFinal = Math.round((notaMetas * 0.5) + (notaCompetencias * 0.5));

  // 4. Classificação Automática
  let classificacao: DesempenhoClassificacao = 'Atende Plenamente';
  if (notaFinal >= 90) {
    classificacao = 'Supera as Expectativas';
  } else if (notaFinal >= 75) {
    classificacao = 'Atende Plenamente';
  } else if (notaFinal >= 60) {
    classificacao = 'Atende Parcialmente';
  } else {
    classificacao = 'Abaixo do Esperado';
  }

  return { notaMetas, notaCompetencias, notaFinal, classificacao };
};

// Dados Iniciais de Demonstração
export const INITIAL_AVALIACOES_SEED: AvaliacaoDesempenhoItem[] = [
  {
    id: 'aval-202608-01',
    colaboradorNome: 'Marcos Souza',
    cargo: 'Empilhadeirista',
    setor: 'Operações / Armazém',
    periodo: 'Agosto / 2026',
    dataAvaliacao: '2026-08-30',
    gestorAvaliador: 'Supervisão de Logística',
    status: 'Validada',
    metas: [
      { id: 'm1', descricao: 'Produtividade de Movimentação e Estivagem', meta: 24, realizado: 26, unidade: 'mov/h', atingimentoPercent: 108, peso: 8, pontuacaoCalculada: 108 },
      { id: 'm2', descricao: 'Conformidade de Check-list Diário da Empilhadeira (F_052)', meta: 100, realizado: 100, unidade: '%', atingimentoPercent: 100, peso: 10, pontuacaoCalculada: 100 },
      { id: 'm3', descricao: 'Eficiência no Consumo e Troca Segura de GLP / Bateria', meta: 95, realizado: 96, unidade: '%', atingimentoPercent: 101, peso: 7, pontuacaoCalculada: 101 },
      { id: 'm4', descricao: 'Índice de Zero Avarias em Sacas de Café e Pallets', meta: 100, realizado: 100, unidade: '%', atingimentoPercent: 100, peso: 10, pontuacaoCalculada: 100 }
    ],
    competencias: [
      { id: 'c1', nome: 'Segurança Operacional e Direção Defensiva', categoria: 'Segurança e Zelo', descricao: 'Cumprimento de limites de velocidade e respeito a pedestres.', nota: 5, peso: 10 },
      { id: 'c2', nome: 'Cuidado e Zelo com o Ativo (Empilhadeira)', categoria: 'Segurança e Zelo', descricao: 'Limpeza e conservação exemplar da máquina.', nota: 5, peso: 9 },
      { id: 'c3', nome: 'Atenção Concentrada e Precisão no Alinhamento', categoria: 'Técnica', descricao: 'Estivagem reta das pilhas no LAG.', nota: 4, peso: 8 },
      { id: 'c4', nome: 'Assiduidade, Pontualidade e Trabalho em Equipe', categoria: 'Comportamental', descricao: 'Zero faltas e ótimo relacionamento.', nota: 5, peso: 8 }
    ],
    notaMetas: 102,
    notaCompetencias: 95,
    notaFinal: 98,
    classificacao: 'Supera as Expectativas',
    pontosFortes: 'Excelente operador, muito zeloso com a empilhadeira e pontual. Zero avarias registradas no mês e autor de ideias de segurança.',
    oportunidadesMelhoria: 'Manter a constância e auxiliar no treinamento de novos operadores no pátio.',
    planoAcaoPDI: 'Participação no programa de multiplicadores internos de direção defensiva no próximo trimestre.'
  },
  {
    id: 'aval-202608-02',
    colaboradorNome: 'Carlos Silva',
    cargo: 'Operador de Armazém',
    setor: 'Operações / Armazém',
    periodo: 'Agosto / 2026',
    dataAvaliacao: '2026-08-30',
    gestorAvaliador: 'Supervisão de Armazém',
    status: 'Validada',
    metas: [
      { id: 'm1', descricao: 'Produtividade na Linha de Ensaque e Costura de Sacas', meta: 110, realizado: 115, unidade: 'sc/h', atingimentoPercent: 105, peso: 8, pontuacaoCalculada: 105 },
      { id: 'm2', descricao: 'Conformidade de Amostragem e Separação de Lotes', meta: 99, realizado: 99.5, unidade: '%', atingimentoPercent: 100, peso: 10, pontuacaoCalculada: 100 },
      { id: 'm3', descricao: 'Organização das Ruas de Café (LAG) e Padrão 5S', meta: 95, realizado: 92, unidade: '%', atingimentoPercent: 97, peso: 8, pontuacaoCalculada: 97 },
      { id: 'm4', descricao: 'Controle de Desperdício e Rompimento de Sacaria', meta: 99.5, realizado: 99.8, unidade: '%', atingimentoPercent: 100, peso: 9, pontuacaoCalculada: 100 }
    ],
    competencias: [
      { id: 'c1', nome: 'Disciplina e Cumprimento de Padrões Operacionais', categoria: 'Técnica', descricao: 'Costura e ensaque de café.', nota: 4, peso: 9 },
      { id: 'c2', nome: 'Uso Rigoroso de EPIs e Ergonomia', categoria: 'Segurança e Zelo', descricao: 'Utilização correta dos equipamentos.', nota: 5, peso: 9 },
      { id: 'c3', nome: 'Agilidade e Ritmo de Trabalho no Rebenefício', categoria: 'Técnica', descricao: 'Ritmo forte no descarregamento.', nota: 4, peso: 8 },
      { id: 'c4', nome: 'Cooperação e Disposição para Aprender', categoria: 'Comportamental', descricao: 'Boa postura com a liderança.', nota: 4, peso: 8 }
    ],
    notaMetas: 100,
    notaCompetencias: 86,
    notaFinal: 93,
    classificacao: 'Supera as Expectativas',
    pontosFortes: 'Agilidade na linha de ensaque e proatividade. Propôs a guia emborrachada que reduziu rasgos de sacaria.',
    oportunidadesMelhoria: 'Aprimorar a organização visual das ferramentas e varrição ao término do expediente.',
    planoAcaoPDI: 'Treinamento de auditor interno de 5S.'
  },
  {
    id: 'aval-202608-03',
    colaboradorNome: 'Lucas Mendes',
    cargo: 'Mecânico / Manutenção',
    setor: 'Manutenção e Engenharia',
    periodo: 'Agosto / 2026',
    dataAvaliacao: '2026-08-30',
    gestorAvaliador: 'Coordenação de Manutenção',
    status: 'Validada',
    metas: [
      { id: 'm1', descricao: 'Cumprimento do Cronograma Preventivo de Máquinas', meta: 95, realizado: 96, unidade: '%', atingimentoPercent: 101, peso: 10, pontuacaoCalculada: 101 },
      { id: 'm2', descricao: 'Tempo Médio de Atendimento de O.S Corretiva (MTTR)', meta: 2.5, realizado: 2.1, unidade: 'horas', atingimentoPercent: 108, peso: 9, pontuacaoCalculada: 108 },
      { id: 'm3', descricao: 'Índice de Retrabalho Técnico (Zero Falha Repetida)', meta: 98, realizado: 97, unidade: '%', atingimentoPercent: 99, peso: 9, pontuacaoCalculada: 99 },
      { id: 'm4', descricao: 'Organização e Ferramental da Oficina Mecânica (5S)', meta: 95, realizado: 90, unidade: '%', atingimentoPercent: 95, peso: 7, pontuacaoCalculada: 95 }
    ],
    competencias: [
      { id: 'c1', nome: 'Capacidade Diagnóstica e Resolução de Problemas', categoria: 'Técnica', descricao: 'Diagnóstico rápido e seguro.', nota: 4, peso: 10 },
      { id: 'c2', nome: 'Segurança em Máquinas e Intervenções (NR-12)', categoria: 'Segurança e Zelo', descricao: 'Bloqueio de energia e EPIs.', nota: 5, peso: 10 },
      { id: 'c3', nome: 'Zelo por Peças Sobressalentes e Almoxarifado', categoria: 'Segurança e Zelo', descricao: 'Baixas no almoxarifado.', nota: 4, peso: 8 },
      { id: 'c4', nome: 'Proatividade e Comunicação com Operadores', categoria: 'Comportamental', descricao: 'Atendimento prestativo.', nota: 4, peso: 8 }
    ],
    notaMetas: 101,
    notaCompetencias: 86,
    notaFinal: 94,
    classificacao: 'Supera as Expectativas',
    pontosFortes: 'Excelente resposta nas ordens de serviço e segurança exemplar durante intervenções mecânicas.',
    oportunidadesMelhoria: 'Melhorar o preenchimento detalhado das causas nos apontamentos de O.S no CAPRI NEXUS.',
    planoAcaoPDI: 'Alinhamento prático sobre análise de falhas em conjunto com a engenharia.'
  }
];

export const STORAGE_KEY_AVALIACOES = 'talos_avaliacoes_desempenho_v1';

export const loadStoredAvaliacoes = (): AvaliacaoDesempenhoItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AVALIACOES);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('[AvaliacaoDesempenho] Erro ao ler dados locais:', e);
  }
  return INITIAL_AVALIACOES_SEED;
};

export const saveStoredAvaliacoes = (items: AvaliacaoDesempenhoItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_AVALIACOES, JSON.stringify(items));
  } catch (e) {
    console.warn('[AvaliacaoDesempenho] Erro ao salvar dados locais:', e);
  }
};

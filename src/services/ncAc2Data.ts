import { NcAc2Record } from '../types/ncAc2Types';
import { db } from './firebaseConfig';
import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot 
} from 'firebase/firestore';

export const STORAGE_KEY_NCAC2 = 'talos_ncac2_records_v1';
const FIRESTORE_COLLECTION = 'nc_ac2_records';

export const INITIAL_MOCK_NCAC2: NcAc2Record[] = [
  {
    id: 'ncac2-2026-001',
    numRegistro: 'NC/AC-2026-001',
    tipo: 'NC/AC',
    dataAbertura: '2026-09-15',
    emitente: 'Pedro Silvério',
    departamento: 'Qualidade',
    origem: 'Interno',
    origemEmpresa: 'Capricórnio Coffees - Armazém 1',
    gravidade: 'Alta',
    descricaoDesvio: 'Identificada contaminação cruzada por poeira de café na linha 2 de rebenefício durante troca de lote de café especial.',
    onde: 'Linha 2 de Rebenefício / Moega 03',
    quando: '15/09/2026 às 14:30',
    quantidadeLoteAfetado: '45 sacas (2.700 kg)',
    acaoImediataContencao: 'Interrupção imediata da linha, segregação física das 45 sacas em palete vermelho e aspiração emergencial da moega.',
    disposicao: 'Retrabalho',
    disposicaoResponsavel: 'Marcos Oliveira',
    disposicaoData: '2026-09-15',
    equipeEnvolvida: [
      { id: '1', nome: 'Pedro Silvério', funcao: 'Coordenador de Qualidade', departamento: 'Qualidade' },
      { id: '2', nome: 'Wilian JCR', funcao: 'Gestor de Processos', departamento: 'Operações' },
      { id: '3', nome: 'Marcos Oliveira', funcao: 'Supervisor de Turno', departamento: 'Produção' }
    ],
    ishikawa: {
      metodo: [
        'Procedimento de limpeza entre lotes não detalhava a ordem de aspiração dos dutos superiores'
      ],
      maquina: [
        'Válvula guilhotina da moega com folga permitindo acúmulo de pó residual'
      ],
      maoDeObra: [
        'Operador recém-admitido sem treinamento no POP de troca de padrão'
      ],
      material: [
        'Café com umidade de 11.2% gerando pó em suspensão acima da média'
      ],
      medicao: [
        'Checklist de liberação da linha foi preenchido antes da inspeção visual interna'
      ],
      meioAmbiente: [
        'Exaustor auxiliar do setor estava desligado para manutenção corretiva'
      ],
      causaRaizConclusiva: 'Inexistência de barreira de vedação pneumática na guilhotina e falha no checklist de liberação de linha.',
      categoriaPrincipal: 'Método'
    },
    fmea: [
      {
        id: 'fmea-1',
        modoFalha: 'Passagem de pó residual de lote anterior',
        efeitoPotencial: 'Contaminação de lote especial e reprovação de cup test',
        causaPotencial: 'Folga mecânica na guilhotina de isolamento',
        severidade: 8,
        ocorrencia: 5,
        deteccao: 4,
        rpn: 160,
        acaoRecomendada: 'Instalar vedação de silicone de alta densidade e sensor de curso',
        responsavel: 'Equipe de Manutenção'
      },
      {
        id: 'fmea-2',
        modoFalha: 'Liberação prematura da moega sem inspeção',
        efeitoPotencial: 'Processamento de café sem conformidade sanitária',
        causaPotencial: 'Checklist manual em papel sem contra-assinatura',
        severidade: 7,
        ocorrencia: 4,
        deteccao: 5,
        rpn: 140,
        acaoRecomendada: 'Digitalizar o checklist de liberação com validação obrigatória',
        responsavel: 'Qualidade'
      }
    ],
    planos5W2H: [
      {
        id: '5w2h-1',
        what: 'Revisão e vedação mecânica da guilhotina da Moega 03',
        why: 'Eliminar o ponto cego de retenção de pó de café entre trocas de padrão',
        where: 'Moega 03 - Linha 2 de Rebenefício',
        whenStart: '2026-09-16',
        whenDeadline: '2026-09-22',
        who: 'Marcos Mecânica',
        how: 'Desmontagem, usinagem da sede da guilhotina e aplicação de guarnição de silicone grau alimentício',
        howMuch: 1250,
        priority: 'Alta',
        status: 'Concluído',
        concluidoEm: '2026-09-21',
        observacoes: 'Teste estanque realizado com 100kg de casca sem vazamento.'
      },
      {
        id: '5w2h-2',
        what: 'Treinamento prático de higienização de linha para operadores',
        why: 'Capacitar a equipe no novo procedimento padronizado de liberação',
        where: 'Sala de Treinamento e Chão de Fábrica',
        whenStart: '2026-09-20',
        whenDeadline: '2026-09-28',
        who: 'Pedro Silvério',
        how: 'Treinamento com prova teórica e checklist guiado na linha',
        howMuch: 400,
        priority: 'Média',
        status: 'Concluído',
        concluidoEm: '2026-09-27',
        observacoes: '8 operadores certificados com nota superior a 9.0.'
      }
    ],
    eficacia: {
      status: 'Eficaz',
      dataValidacao: '2026-10-02',
      responsavel: 'Pedro Silvério',
      parecer: 'Após 15 trocas de lote subsequentes, nenhuma ocorrência de contaminação cruzada foi detectada. Ação 100% eficaz.',
      evidencias: 'Laudos de classificação laboratorial dos lotes CE055980 a CE056020 sem alterações.'
    },
    workflowStage: 'encerrada',
    statusGeral: 'Concluído',
    criadoEm: '2026-09-15T14:45:00.000Z',
    atualizadoEm: '2026-10-02T16:00:00.000Z',
    criadoPor: 'Pedro Silvério'
  },
  {
    id: 'ncac2-2026-002',
    numRegistro: 'NC/AC-2026-002',
    tipo: 'NC/AC',
    dataAbertura: '2026-09-28',
    emitente: 'Wilian JCR',
    departamento: 'Logística',
    origem: 'Cliente',
    origemEmpresa: 'Exportadora Santos & Cia',
    gravidade: 'Média',
    descricaoDesvio: 'Identificada etiqueta de identificação de sacaria com código de barras ilegível no leitor óptico do cliente.',
    onde: 'Doca 02 de Embarque de Contêineres',
    quando: '28/09/2026 às 09:15',
    quantidadeLoteAfetado: '320 sacas',
    acaoImediataContencao: 'Reimpressão imediata das etiquetas afetadas e re-etiquetagem antes da lacração do contêiner.',
    disposicao: 'Retrabalho',
    disposicaoResponsavel: 'Carlos Logística',
    disposicaoData: '2026-09-28',
    equipeEnvolvida: [
      { id: '1', nome: 'Wilian JCR', funcao: 'Gestor de Processos', departamento: 'Operações' },
      { id: '2', nome: 'Carlos Logística', funcao: 'Encarregado de Expedição', departamento: 'Logística' }
    ],
    ishikawa: {
      metodo: [
        'Velocidade de impressão configurada no máximo no software da impressora térmica'
      ],
      maquina: [
        'Cabeçote térmico da impressora Zebra com sujeira de resíduo adesivo'
      ],
      maoDeObra: [
        'Operador não realizou teste de bip com leitor antes de colar na sacaria'
      ],
      material: [
        'Ribbon cera/resina com lote de qualidade inferior gerando desbotamento rápido'
      ],
      medicao: [
        'Sem gabarito de validação de contraste do código de barras'
      ],
      meioAmbiente: [
        'Alta umidade no galpão durante a madrugada afetou a fixação inicial'
      ],
      causaRaizConclusiva: 'Cabeçote térmico desgastado e ribbon com densidade inadequada para a superfície de juta/polipropileno.',
      categoriaPrincipal: 'Máquina'
    },
    fmea: [
      {
        id: 'fmea-3',
        modoFalha: 'Código de barras ilegível no porto',
        efeitoPotencial: 'Atraso no desembaraço aduaneiro e aplicação de taxa de estadia (demurrage)',
        causaPotencial: 'Desgaste de cabeçote de impressão e falta de limpeza diária',
        severidade: 7,
        ocorrencia: 4,
        deteccao: 3,
        rpn: 84,
        acaoRecomendada: 'Substituir cabeçote térmico e criar rotina de limpeza com álcool isopropílico',
        responsavel: 'Carlos Logística'
      }
    ],
    planos5W2H: [
      {
        id: '5w2h-3',
        what: 'Substituição do cabeçote térmico e implantação de kit de limpeza diária',
        why: 'Garantir nitidez absoluta e leitura 100% dos códigos de barras nos embarques',
        where: 'Bancada de Expedição - Armazém Central',
        whenStart: '2026-09-29',
        whenDeadline: '2026-10-05',
        who: 'TI / Manutenção',
        how: 'Aquisição de cabeçote original Zebra 300dpi e abastecimento de lenços isopropílicos',
        howMuch: 890,
        priority: 'Média',
        status: 'Concluído',
        concluidoEm: '2026-10-04',
        observacoes: 'Cabeçote trocado e alinhado perfeitamente.'
      },
      {
        id: '5w2h-4',
        what: 'Inserir bip obrigatório da 1ª etiqueta de cada lote no leitor portátil',
        why: 'Evitar colagem de etiquetas sem teste prévio de legibilidade',
        where: 'Doca de Embarque',
        whenStart: '2026-10-01',
        whenDeadline: '2026-10-10',
        who: 'Carlos Logística',
        how: 'Instrução de trabalho afixada ao lado da impressora exigindo teste de bip gravado',
        howMuch: 0,
        priority: 'Média',
        status: 'Em Andamento',
        observacoes: 'Fase de acompanhamento da adesão da equipe.'
      }
    ],
    eficacia: {
      status: 'Em Análise',
      dataValidacao: '2026-10-12',
      responsavel: 'Wilian JCR',
      parecer: 'Aguardando embarque dos próximos 3 lotes para avaliação estatística da leitura.',
      evidencias: 'Leituras parciais apontam 100% de conformidade nas docas.'
    },
    workflowStage: 'execucao',
    statusGeral: 'Em Andamento',
    criadoEm: '2026-09-28T09:30:00.000Z',
    atualizadoEm: '2026-10-04T11:00:00.000Z',
    criadoPor: 'Wilian JCR'
  },
  {
    id: 'ncac2-2026-003',
    numRegistro: 'NC/AC-2026-003',
    tipo: 'NC/AC',
    dataAbertura: '2026-10-05',
    emitente: 'Pedro Silvério',
    departamento: 'Manutenção',
    origem: 'Auditoria',
    origemEmpresa: 'Certificadora Rainforest Alliance',
    gravidade: 'Crítica',
    descricaoDesvio: 'Sensor de temperatura do secador rotativo 01 apresentando desvio de leitura de +8°C em relação ao termômetro de calibração padrão.',
    onde: 'Complexo de Secadores / Secador 01',
    quando: '05/10/2026 às 11:00',
    quantidadeLoteAfetado: 'Lote piloto de café descascado',
    acaoImediataContencao: 'Interrupção do queimador, chaveamento para modo manual e acionamento de termômetro portátil digital aferido.',
    disposicao: 'Retrabalho',
    disposicaoResponsavel: 'Engenharia Térmica',
    disposicaoData: '2026-10-05',
    equipeEnvolvida: [
      { id: '1', nome: 'Pedro Silvério', funcao: 'Auditor Líder', departamento: 'Qualidade' },
      { id: '2', nome: 'Equipe Manutenção Elétrica', funcao: 'Técnicos de Instrumentação', departamento: 'Manutenção' }
    ],
    ishikawa: {
      metodo: [
        'Periodicidade de calibração do PT100 estava definida para anual em vez de semestral'
      ],
      maquina: [
        'Transmissor de temperatura 4-20mA com descalibração do zero e span'
      ],
      maoDeObra: [
        'Operador não confrontava a leitura da IHM com a medição de mercúrio padrão'
      ],
      material: [
        'Cabo de compensação com blindagem rompida causando ruído eletromagnético'
      ],
      medicao: [
        'Falta de padrão RBC no armazém para conferência interna mensal'
      ],
      meioAmbiente: [
        'Pico de calor no painel elétrico provocando deriva térmica no conversor'
      ],
      causaRaizConclusiva: 'Ruptura na malha de blindagem do sinal analógico e ausência de ventilação forçada no painel de comando do secador.',
      categoriaPrincipal: 'Material'
    },
    fmea: [
      {
        id: 'fmea-4',
        modoFalha: 'Sobreaquecimento da massa de café por leitura incorreta de temperatura',
        efeitoPotencial: 'Perda sensorial da bebida (fermentação indesejada) e desvalorização do lote',
        causaPotencial: 'Ruído no sinal do PT100 induzindo erro de controle PID',
        severidade: 9,
        ocorrencia: 6,
        deteccao: 5,
        rpn: 270,
        acaoRecomendada: 'Substituir cabeamento por par trançado blindado individual e instalar termostato de segurança redundante',
        responsavel: 'Manutenção Elétrica'
      }
    ],
    planos5W2H: [
      {
        id: '5w2h-5',
        what: 'Troca do cabo do sensor de temperatura por cabo blindado e calibração RBC',
        why: 'Eliminar interferência eletromagnética e garantir controle térmico preciso de secagem',
        where: 'Secador Rotativo 01',
        whenStart: '2026-10-06',
        whenDeadline: '2026-10-12',
        who: 'Eletricista de Manutenção',
        how: 'Passagem de conduíte dedicado e ligação de cabo blindado até a entrada analógica do CLP',
        howMuch: 1450,
        priority: 'Crítica',
        status: 'Em Andamento',
        observacoes: 'Material recebido no almoxarifado, instalação agendada.'
      },
      {
        id: '5w2h-6',
        what: 'Instalação de termostato mecânico redundante de corte de chama aos 45°C',
        why: 'Barreira física de segurança passiva contra sobreaquecimento mesmo em falha de sensor',
        where: 'Fornalha do Secador 01',
        whenStart: '2026-10-08',
        whenDeadline: '2026-10-15',
        who: 'Engenharia de Manutenção',
        how: 'Instalação de termostato capilar independente com intertravamento elétrico na contatora do exaustor',
        howMuch: 780,
        priority: 'Alta',
        status: 'Não Iniciado',
        observacoes: 'Aguardando aprovação de compras.'
      }
    ],
    eficacia: {
      status: 'Pendente',
      parecer: 'Ações corretivas em execução. Validação de eficácia prevista após 5 bateladas com café cereja.'
    },
    workflowStage: 'plano_5w2h',
    statusGeral: 'Em Andamento',
    criadoEm: '2026-10-05T11:20:00.000Z',
    atualizadoEm: '2026-10-06T08:30:00.000Z',
    criadoPor: 'Pedro Silvério'
  }
];

export function loadStoredNcAc2Records(): NcAc2Record[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return INITIAL_MOCK_NCAC2;
}

export function saveStoredNcAc2Records(records: NcAc2Record[]) {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2, JSON.stringify(records));
  } catch (_) {}
}

export async function fetchNcAc2FromFirestore(): Promise<NcAc2Record[]> {
  try {
    const colRef = collection(db, FIRESTORE_COLLECTION);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const docs: NcAc2Record[] = [];
      snap.forEach(docSnap => {
        docs.push({ id: docSnap.id, ...docSnap.data() } as NcAc2Record);
      });
      return docs;
    }
  } catch (err) {
    console.warn('Erro ao buscar registros da NCAC 2 no Firestore:', err);
  }
  return [];
}

export async function syncNcAc2ToFirestore(record: NcAc2Record): Promise<void> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION, record.id);
    await setDoc(docRef, record, { merge: true });
  } catch (err) {
    console.warn('Erro ao sincronizar registro com Firestore:', err);
  }
}

export async function deleteNcAc2FromFirestore(recordId: string): Promise<void> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION, recordId);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Erro ao excluir registro no Firestore:', err);
  }
}

// ---------------------------------------------------------------------------
// SUGESTÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SUGESTOES = 'talos_ncac2_sugestoes_v1';

export const INITIAL_NCAC2_SUGESTOES: any[] = [
  {
    id: 'sug-nc2-01',
    sugestao: 'Implantar checklist digital com trava antes de rodar novos lotes de café na linha 2.',
    ondeSeAplica: 'Linha 2 de Rebenefício / Qualidade',
    criadoPor: 'Wilian JCR',
    criadoEm: '2026-09-20T10:30:00.000Z',
    data: '20/09/2026',
    hora: '10:30',
    status: 'APLICADO',
    atualizadoPor: 'Wilian JCR',
    atualizadoEm: '2026-09-22T14:00:00.000Z'
  },
  {
    id: 'sug-nc2-02',
    sugestao: 'Criar alerta sonoro/visual na impressora Zebra em caso de ribbon próximo do fim para evitar falha no código de barras.',
    ondeSeAplica: 'Expedição / Logística',
    criadoPor: 'Pedro Silvério',
    criadoEm: '2026-09-29T15:00:00.000Z',
    data: '29/09/2026',
    hora: '15:00',
    status: 'PENDENTE'
  }
];

export function loadStoredNcAc2Sugestoes(): any[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_SUGESTOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_NCAC2_SUGESTOES;
}

export function saveStoredNcAc2Sugestoes(sugestoes: any[]) {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_SUGESTOES, JSON.stringify(sugestoes));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// LOGS DE AUDITORIA DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_LOGS = 'talos_ncac2_logs_v1';

export const INITIAL_NCAC2_LOGS: any[] = [
  {
    id: 'log-nc2-01',
    dataHora: '15/09/2026 14:45',
    timestamp: new Date('2026-09-15T14:45:00').getTime(),
    acao: 'Abertura de NC',
    evento: 'Registro NC/AC-2026-001',
    detalhes: 'Ocorrência registrada no setor Qualidade com prioridade Alta.',
    usuario: 'Pedro Silvério',
    registroId: 'ncac2-2026-001'
  },
  {
    id: 'log-nc2-02',
    dataHora: '16/09/2026 09:30',
    timestamp: new Date('2026-09-16T09:30:00').getTime(),
    acao: 'Análise de Causa',
    evento: 'Ishikawa 6M preenchido',
    detalhes: 'Causa raiz principal definida: Inexistência de barreira de vedação pneumática na guilhotina.',
    usuario: 'Pedro Silvério',
    registroId: 'ncac2-2026-001'
  },
  {
    id: 'log-nc2-03',
    dataHora: '16/09/2026 11:00',
    timestamp: new Date('2026-09-16T11:00:00').getTime(),
    acao: 'Plano 5W2H',
    evento: '2 Ações vinculadas',
    detalhes: 'Ações corretivas estruturadas para manutenção mecânica e treinamento operacional.',
    usuario: 'Wilian JCR',
    registroId: 'ncac2-2026-001'
  },
  {
    id: 'log-nc2-04',
    dataHora: '02/10/2026 16:00',
    timestamp: new Date('2026-10-02T16:00:00').getTime(),
    acao: 'Verificação de Eficácia',
    evento: 'Eficácia Aprovada (100%)',
    detalhes: 'Parecer técnico conclusivo favorável. Ocorrência encerrada com sucesso.',
    usuario: 'Pedro Silvério',
    registroId: 'ncac2-2026-001'
  }
];

export function loadStoredNcAc2Logs(): any[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_NCAC2_LOGS;
}

export function saveStoredNcAc2Logs(logs: any[]) {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOGS, JSON.stringify(logs));
  } catch (_) {}
}

export function addNcAc2Log(acao: string, evento: string, detalhes: string, usuario: string, registroId?: string) {
  try {
    const current = loadStoredNcAc2Logs();
    const now = new Date();
    const dataHora = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    const newEntry = {
      id: `log-nc2-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dataHora,
      timestamp: now.getTime(),
      acao,
      evento,
      detalhes,
      usuario: usuario || 'Gestor da Qualidade',
      registroId
    };
    saveStoredNcAc2Logs([newEntry, ...current]);
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// NOTIFICAÇÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_NOTIFICACOES = 'talos_ncac2_notificacoes_v1';

export function loadStoredNcAc2Notificacoes(): any[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_NOTIFICACOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredNcAc2Notificacoes(notifs: any[]) {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_NOTIFICACOES, JSON.stringify(notifs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
  } catch (_) {}
}

import {
  PerfilAcessoChecklist,
  ItemChecklistConfig,
  VeiculoPatio,
  CadastroMotoristaHistorico
} from './types';

export const STORAGE_PATIO_KEYS = {
  VEICULOS: 'caprinexus_patio_veiculos_v1',
  CHECKLISTS: 'caprinexus_patio_checklists_v1',
  DOCUMENTACAO: 'caprinexus_patio_docs_embarque_v1',
  MOTORISTAS: 'caprinexus_patio_motoristas_v1',
  ACTIVE_TAB: 'caprinexus_patio_active_tab_v1',
  ACTIVE_CHECKLIST_ROLE: 'caprinexus_patio_active_role_v1'
};

export const CHECKLIST_CONFIGS_BY_ROLE: Record<
  PerfilAcessoChecklist,
  {
    titulo: string;
    subtitulo: string;
    descricao: string;
    itens: ItemChecklistConfig[];
    dicaFotos: string;
    temaCor: string;
  }
> = {
  portaria: {
    titulo: 'Checklist da Portaria',
    subtitulo: 'Identificação, condições externas e liberação de entrada',
    descricao: 'Conferência visual primária na chegada do veículo. Fotos da frente, lateral, traseira, lacre, tanque, eixos e parabarro são exigidas.',
    dicaFotos: 'Registre fotos da frente com a placa legível, laterais, traseira, lacre e detalhes do veículo.',
    temaCor: 'amber',
    itens: [
      { id: 'frente', texto: 'Foto frontal do veículo registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto com placa legível e cabine frontal.' },
      { id: 'lateral', texto: 'Foto lateral do veículo registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto completa da lateral da carroceria/carreta.' },
      { id: 'traseira', texto: 'Foto traseira do veículo registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto traseira mostrando placa e para-choque.' },
      { id: 'lacre', texto: 'Lacre e condição externa registrados', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do lacre de chegada e condições externas.' },
      { id: 'tanque', texto: 'Foto do tanque de combustível registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do tanque e ausência de vazamento.' },
      { id: 'eixos', texto: 'Foto dos eixos registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do conjunto de rodagem e eixos.' },
      { id: 'parabarro', texto: 'Foto do parabarro registrada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do parabarro e conservação traseira.' },
      { id: 'vazamento_oleo', texto: 'Há vazamento de óleo?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Seletor Conforme (Não há vazamento) ou Não Conforme (Há vazamento).' },
      { id: 'precisa_limpeza', texto: 'O veículo precisa de limpeza?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Indicar se a carroceria necessita de varrição/limpeza.' },
      { id: 'forracao_portaria', texto: 'O caminhão está com forração?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Sim', 'Não'], orientacao: 'Selecione se já possui forração na portaria.' },
      { id: 'embarcador_portaria', texto: 'Há acompanhamento de embarcador?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Sim', 'Não'], orientacao: 'Indique se o cliente acompanhará a vistoria.' },
      { id: 'validacao_amostra_portaria', texto: 'O embarcador exige validação do café pela Classificação?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Sim', 'Não'], orientacao: 'Determina direcionamento para laboratório da Qualidade.' },
      { id: 'observacoes', texto: 'Observações da Portaria', bloqueante: false, obrigatorio: false, exigeFoto: false, tipoResposta: 'text', orientacao: 'Descreva ocorrências ou observações da portaria.' }
    ]
  },
  balanca: {
    titulo: 'Checklist da Balança',
    subtitulo: 'Pesagens e liberação para saída',
    descricao: 'Conferência metrológica oficial de pesagem e vinculação do ticket de entrada e saída.',
    dicaFotos: 'Anexe comprovante do ticket de pesagem emitido ou display da balança.',
    temaCor: 'cyan',
    itens: [
      { id: 'placa', texto: 'Placa e veículo conferidos na balança', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Veículo 100% sobre a balança e conferência visual da placa.' },
      { id: 'peso', texto: 'Peso registrado e compatível', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Captura da tara ou peso bruto confirmada no visor.' },
      { id: 'comprovante', texto: 'Comprovante da pesagem anexado (Ticket)', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto nítida do ticket oficial impresso pela balança.' },
      { id: 'divergencia', texto: 'Pesagem sem divergência', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Conferência se o peso bate com a margem tolerada da NF.' },
      { id: 'observacoes', texto: 'Observações da Balança', bloqueante: false, obrigatorio: false, exigeFoto: false, tipoResposta: 'text', orientacao: 'Notas ou justificativas de eventuais desvios de pesagem.' }
    ]
  },
  armazem: {
    titulo: 'Checklist do Armazém',
    subtitulo: 'Doca, carregamento e evidências da movimentação',
    descricao: 'Inspeção interna do contêiner, forração, integridade de doca e registro da estufagem.',
    dicaFotos: 'Registre fotos da doca, contêiner limpo, piso e estufagem/carga.',
    temaCor: 'teal',
    itens: [
      { id: 'estrutura', texto: 'Estrutura do contêiner sem avarias', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Paredes sem furos, teto estanque e travas operacionais.' },
      { id: 'limpeza', texto: 'Interior limpo, seco e sem odores', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto obrigatória do contêiner vazio e seco.' },
      { id: 'piso', texto: 'Piso em boas condições', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do assoalho do contêiner sem pregos, lascas ou umidade.' },
      { id: 'carga', texto: 'Carga, quantidade e acondicionamento conferidos', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto da forração kraft e da carga devidamente estufada.' },
      { id: 'observacoes', texto: 'Observações do Armazém', bloqueante: false, obrigatorio: false, exigeFoto: false, tipoResposta: 'text', orientacao: 'Doca utilizada, lacres provisórios ou ocorrências na estufagem.' }
    ]
  },
  qualidade: {
    titulo: 'Checklist da Qualidade',
    subtitulo: 'Classificação, validação de amostra e registro de ocorrência',
    descricao: 'Amostragem de café na sonda, umidade, impurezas e aprovação sensorial e física.',
    dicaFotos: 'Registre evidências da amostra, laudo ou da classificação quando necessário.',
    temaCor: 'emerald',
    itens: [
      { id: 'condicao', texto: 'Condição da carga aprovada', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto da amostra coletada ou do padrão de grão inspecionado.' },
      { id: 'contaminacao', texto: 'Sem contaminação, umidade ou odor', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto do teste de umidade ou ausência de grãos ardidos/mofo.' },
      { id: 'aprovacao_amostra', texto: 'Amostra validada pelo embarcador', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Não se aplica', 'Pendente', 'Validado'], orientacao: 'Se o cliente exigiu, selecionar Validado antes de prosseguir.' },
      { id: 'liberacao', texto: 'Carga liberada pela Qualidade', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Liberação expressa para descarregar ou estufar.' },
      { id: 'observacoes', texto: 'Parecer da Qualidade', bloqueante: false, obrigatorio: false, exigeFoto: false, tipoResposta: 'text', orientacao: 'Laudo de peneira, defeitos e notas sensoriais da prova.' }
    ]
  },
  logistica: {
    titulo: 'Checklist da Logística',
    subtitulo: 'Documentação, embarcador e requisitos da operação',
    descricao: 'Conferência de documentação fiscal, liberação do embarcador, booking e forração.',
    dicaFotos: 'Registre documentos fiscais ou evidências exigidas pelo embarcador.',
    temaCor: 'indigo',
    itens: [
      { id: 'referencia', texto: 'Referência, reserva e operação conferidas', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Validação da instrução de embarque e reserva de booking.' },
      { id: 'destino', texto: 'Destino e transportadora conferidos', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'boolean', orientacao: 'Conferência de endereço de entrega e dados do transportador.' },
      { id: 'forracao', texto: 'Situação da forração do caminhão conferida', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Não se aplica', 'Pendente', 'Validada'], orientacao: 'Se marcada como Pendente, bloqueia a saída da Logística.' },
      { id: 'embarcador', texto: 'A operação terá acompanhamento de embarcador?', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Não', 'Sim'], orientacao: 'Se Sim, a aprovação do caminhão e da carga são bloqueantes.' },
      { id: 'validacao_amostra', texto: 'O embarcador exige validação de café/amostra pela Classificação?', bloqueante: false, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Não', 'Sim'], orientacao: 'Indicar necessidade de laudo da mesa de prova.' },
      { id: 'aprovacao_caminhao', texto: 'Condição do caminhão validada pelo embarcador', bloqueante: true, obrigatorio: true, exigeFoto: false, tipoResposta: 'select', opcoes: ['Não se aplica', 'Pendente', 'Validado'], orientacao: 'Liberação formal do veículo pelo cliente.' },
      { id: 'documentos', texto: 'Documentos compatíveis com o atendimento (NF / CT-e / Romaneio)', bloqueante: true, obrigatorio: true, exigeFoto: true, tipoResposta: 'boolean', orientacao: 'Foto obrigatória do documento fiscal, romaneio ou canhoto.' },
      { id: 'observacoes', texto: 'Observações da Logística', bloqueante: false, obrigatorio: false, exigeFoto: false, tipoResposta: 'text', orientacao: 'Observações comerciais, fiscais ou instruções portuárias.' }
    ]
  }
};

export const INITIAL_MOTORISTAS_MOCK: CadastroMotoristaHistorico[] = [
  {
    placa: 'BRA2E19',
    motorista: 'Sebastião Antunes Silva',
    cpf: '123.456.789-00',
    whatsapp: '(14) 99812-3456',
    transportadora: 'TransAgrícola Ourinhos Ltda',
    ultimaVisita: '2026-10-04'
  },
  {
    placa: 'GHJ8841',
    motorista: 'Carlos Eduardo Nogueira',
    cpf: '234.567.890-11',
    whatsapp: '(14) 99745-1122',
    transportadora: 'Expresso Cafezal Transporte',
    ultimaVisita: '2026-10-05'
  },
  {
    placa: 'RTY4410',
    motorista: 'Marcos Vinicius Pereira',
    cpf: '345.678.901-22',
    whatsapp: '(11) 98765-4321',
    transportadora: 'LogTrans Container Express',
    ultimaVisita: '2026-10-06'
  },
  {
    placa: 'KMN7720',
    motorista: 'Adilson de Oliveira',
    cpf: '456.789.012-33',
    whatsapp: '(43) 99112-9988',
    transportadora: 'Rodoviário Norte do Paraná',
    ultimaVisita: '2026-10-02'
  }
];

export const INITIAL_VEICULOS_PATIO_MOCK: VeiculoPatio[] = [
  {
    id: 'patio_001',
    placa: 'BRA2E19',
    cavalo: 'Scania R450',
    carreta: 'Carreta Graneleira 3 Eixos',
    motorista: 'Sebastião Antunes Silva',
    cpf: '123.456.789-00',
    whatsapp: '(14) 99812-3456',
    transportadora: 'TransAgrícola Ourinhos Ltda',
    origem: 'Fazenda Santa Tereza - Fartura/SP',
    destino: 'Armazém LAG Capricornio - Ourinhos/SP',
    operacao: 'Recebimento Próprio',
    tipoCafe: 'Café Arábica Natural',
    forracao: 'Sim',
    embarcadorExigeValidacao: false,
    doca: 'Doca 02 (Descarga Grãos)',
    status: 'Armazém',
    bloqueado: false,
    dataEntrada: new Date().toISOString().slice(0, 10),
    horaEntrada: '08:15',
    fotos: [
      {
        id: 'foto_01',
        tipo: 'frente',
        url: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=400&q=80',
        descricao: 'Frente do caminhão e placa BRA2E19',
        data: '08:16'
      },
      {
        id: 'foto_02',
        tipo: 'lateral',
        url: 'https://images.unsplash.com/photo-1586191582066-508be6560965?auto=format&fit=crop&w=400&q=80',
        descricao: 'Lateral e integridade da lona',
        data: '08:18'
      }
    ],
    checklistsConcluidos: {
      portaria: true,
      balanca: true
    },
    observacoes: 'Descarga prevista de 480 sacas de café arábica natural lote 2026-TEREZA.',
    criadoEm: new Date(Date.now() - 3600000 * 3).toISOString()
  },
  {
    id: 'patio_002',
    placa: 'RTY4410',
    cavalo: 'Volvo FH 540',
    carreta: 'Porta-Contêiner 40 pés',
    motorista: 'Marcos Vinicius Pereira',
    cpf: '345.678.901-22',
    whatsapp: '(11) 98765-4321',
    transportadora: 'LogTrans Container Express',
    origem: 'Pátio Santos / MSC Depósito',
    destino: 'Porto de Santos (Exportação)',
    operacao: 'Expedição Contêiner',
    tipoCafe: 'Café Arábica Especial (Bags)',
    forracao: 'Sim',
    embarcadorExigeValidacao: true,
    embarcadorAprovado: false,
    doca: 'Doca 01 (Estufagem)',
    status: 'Armazém',
    bloqueado: true,
    motivoBloqueio: 'Aguardando validação formal de fotos e forração pelo Embarcador',
    dataEntrada: new Date().toISOString().slice(0, 10),
    horaEntrada: '09:00',
    fotos: [
      {
        id: 'foto_03',
        tipo: 'frente',
        url: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=400&q=80',
        descricao: 'Frente do cavalo mecânico RTY4410',
        data: '09:02'
      },
      {
        id: 'foto_04',
        tipo: 'inspecao',
        url: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=400&q=80',
        descricao: 'Contêiner vazio CAAU2941057 com forração kraft',
        data: '09:20'
      }
    ],
    checklistsConcluidos: {
      portaria: true,
      balanca: true
    },
    observacoes: 'Booking MSC273895306. Aguardando envio da aprovação para liberar estufagem final.',
    criadoEm: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 'patio_003',
    placa: 'GHJ8841',
    cavalo: 'Mercedes-Benz Actros',
    carreta: 'Carreta Sider Fechada',
    motorista: 'Carlos Eduardo Nogueira',
    cpf: '234.567.890-11',
    whatsapp: '(14) 99745-1122',
    transportadora: 'Expresso Cafezal Transporte',
    origem: 'Armazém Capricornio - Ourinhos/SP',
    destino: 'Torrefação São Paulo Capital',
    operacao: 'Expedição Mercado Interno',
    tipoCafe: 'Café em Grãos Padrão Gourmet',
    forracao: 'Não',
    embarcadorExigeValidacao: false,
    doca: 'Doca 03 (Expedição)',
    status: 'Liberação',
    bloqueado: false,
    dataEntrada: new Date().toISOString().slice(0, 10),
    horaEntrada: '07:30',
    fotos: [
      {
        id: 'foto_05',
        tipo: 'lacre',
        url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=400&q=80',
        descricao: 'Lacre de saída CAPRI-89912 aplicado',
        data: '10:45'
      }
    ],
    checklistsConcluidos: {
      portaria: true,
      balanca: true,
      armazem: true,
      qualidade: true,
      logistica: true
    },
    observacoes: 'Carregamento finalizado. Aguardando apenas impressão da nota fiscal para saída.',
    criadoEm: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: 'patio_004',
    placa: 'KMN7720',
    cavalo: 'Scania G380',
    carreta: 'Caçamba Basculante',
    motorista: 'Adilson de Oliveira',
    cpf: '456.789.012-33',
    whatsapp: '(43) 99112-9988',
    transportadora: 'Rodoviário Norte do Paraná',
    origem: 'Cooperativa Parceira - Londrina/PR',
    destino: 'Armazém Capricornio - Ourinhos/SP',
    operacao: 'Recebimento Terceiros',
    tipoCafe: 'Café em Coco / Bica Corrida',
    forracao: 'Pendente',
    embarcadorExigeValidacao: false,
    status: 'Portaria',
    bloqueado: true,
    motivoBloqueio: 'Forração pendente de verificação antes de entrar no pátio',
    dataEntrada: new Date().toISOString().slice(0, 10),
    horaEntrada: '10:10',
    fotos: [],
    checklistsConcluidos: {},
    observacoes: 'Aguardando vistoria externa de forração pela equipe da portaria.',
    criadoEm: new Date(Date.now() - 1800000).toISOString()
  },
  {
    id: 'document-43e725ef-287c-4a28-8f61-5307ff92a896',
    placa: 'TZT-6A62',
    cavalo: 'Scania R500',
    carreta: 'Porta-Contêiner 40 pés',
    motorista: 'Erick Roberto De Andrade Dias',
    cpf: '—',
    whatsapp: '(14) 99182-7722',
    transportadora: 'TOLIMAN',
    origem: 'Armazém Ourinhos - Ourinhos/SP',
    destino: 'Porto de Santos / Exportação',
    operacao: 'Expedição Contêiner',
    tipoCafe: 'Café Arábica Especial (Contêiner)',
    forracao: 'Sim',
    embarcadorExigeValidacao: true,
    embarcadorAprovado: true,
    doca: 'A definir',
    status: 'Finalizado',
    bloqueado: false,
    ultimaPesagem: '19175 kg',
    dataEntrada: '2026-09-11',
    horaEntrada: '14:20',
    dataSaida: '2026-09-11',
    horaSaida: '17:00:09',
    fotos: [],
    checklistsConcluidos: {
      portaria: true,
      balanca: true,
      armazem: true,
      qualidade: true,
      logistica: true
    },
    auditoriaHistorico: [
      {
        etapa: 'Logística',
        responsavel: 'Luis Henrique dos Santos',
        dataHora: '11/09/2026, 17:00:09',
        transicao: 'CHECKLIST_DOCUMENTAL → FINALIZADO',
        observacao: 'Checklist de embarque concluído por Luis Henrique dos Santos.'
      }
    ],
    observacoes: 'Atendimento concluído com sucesso e lacre validado.',
    criadoEm: '2026-09-11T14:20:00.000Z'
  }
];

export const INITIAL_DOCS_EMBARQUE_MOCK = [
  {
    id: 'doc_rascunho_01',
    status: 'rascunho' as const,
    movementType: 'Exit / Saída' as const,
    contract: '432593550018, 432693550205',
    reference: 'CC-112/26',
    booking: 'SAOA92647600',
    vessel: 'MAERSK JAIPUR',
    destination: 'HAMBURG, GERMANY',
    oic: '02-1249-2026',
    container: 'HMMU2177994',
    temporarySeal: 'TEMP-9912',
    finalSeal: 'MSCS449012',
    truck: 'RTY4410',
    trailer: 'CAR-0988',
    quantity: 320,
    unit: 'Bags / Sacas',
    netWeight: 19200,
    carrier: 'LogTrans Container Express',
    driver: 'Marcos Vinicius Pereira',
    location: 'Ourinhos - SP',
    date: '2026-09-29',
    customerEmail: 'traffic@capricorniocoffees.com.br',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-09-29T10:00:00.000Z'
  },
  {
    id: 'doc_rascunho_02',
    status: 'rascunho' as const,
    movementType: 'Exit / Saída' as const,
    contract: '432693550190',
    reference: 'CC-114/26',
    booking: 'SAOG57382600',
    vessel: 'ONE HUMBER',
    destination: 'ROTTERDAM, NETHERLANDS',
    oic: '02-1250-2026',
    container: 'ONEU2930785',
    temporarySeal: 'TEMP-9914',
    finalSeal: 'ONE-887123',
    truck: 'BRA2E19',
    trailer: 'TR-4411',
    quantity: 320,
    unit: 'Bags / Sacas',
    netWeight: 19200,
    carrier: 'TransAgrícola Ourinhos Ltda',
    driver: 'Sebastião Antunes Silva',
    location: 'Ourinhos - SP',
    date: '2026-05-10',
    customerEmail: 'traffic@capricorniocoffees.com.br',
    containerChecklist: {},
    photos: [],
    criadoEm: '2026-05-10T14:30:00.000Z'
  },
  {
    id: 'doc_001',
    status: 'finalizado' as const,
    movementType: 'Exit / Saída' as const,
    contract: 'CTR-2026-CAPRI-089',
    reference: 'CC-109/26',
    booking: '273895306',
    vessel: 'MSC ILONA',
    destination: 'HAMBURG, GERMANY',
    oic: '02-1249-2026',
    container: 'CAAU2941057',
    temporarySeal: 'TEMP-9912',
    finalSeal: 'MSCS449012',
    truck: 'RTY4410',
    trailer: 'CAR-0988',
    quantity: 320,
    unit: 'Bags / Sacas',
    netWeight: 19200,
    carrier: 'LogTrans Container Express',
    driver: 'Marcos Vinicius Pereira',
    location: 'Ourinhos - SP',
    date: new Date().toISOString().slice(0, 10),
    customerEmail: 'traffic@capricorniocoffees.com.br',
    containerChecklist: {
      check_clean_residues: 'NÃO',
      check_clean_odor: 'NÃO',
      check_structure_holes: 'NÃO',
      check_structure_seals: 'SIM',
      check_final_approved: 'SIM'
    },
    photos: [
      {
        id: 'p1',
        tipo: 'carga' as const,
        url: 'https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=400&q=80',
        descricao: 'Contêiner vazio forrado',
        data: '2026-10-06'
      }
    ],
    criadoEm: new Date(Date.now() - 3600000 * 2).toISOString()
  }
];

// Parser inteligente do texto copiado do Easy (Fuzzy aliases matching)
export const EASY_ALIASES: Record<string, string[]> = {
  movementType: ['tipo de movimentacao', 'movimentacao', 'movement type', 'entrada saida', 'tipo operacao', 'operacao'],
  contract: ['contrato', 'contract', 'contrato numero', 'contract number', 'ctr'],
  reference: ['referencia', 'reference', 'processo', 'process', 'ref'],
  booking: ['booking', 'reserva', 'booking number', 'reserva numero'],
  vessel: ['vessel', 'navio', 'ship', 'embarcacao'],
  destination: ['destination', 'destino', 'porto destino', 'port of destination', 'porto'],
  oic: ['oic', 'certificado oic'],
  container: ['container', 'conteiner', 'numero container', 'container number', 'cntr'],
  temporarySeal: ['lacre provisorio', 'temporary seal', 'seal temporary', 'lacre temp'],
  finalSeal: ['lacre definitivo', 'final seal', 'seal', 'lacre', 'lacre oficial'],
  truck: ['cavalo', 'truck', 'placa cavalo', 'veiculo', 'vehicle', 'placa'],
  trailer: ['carreta', 'trailer', 'placa carreta', 'reboque'],
  quantity: ['quantidade', 'quantity', 'qtd', 'sacas', 'volume'],
  unit: ['unidade', 'unit', 'tipo embalagem'],
  netWeight: ['peso liquido', 'net weight', 'peso', 'weight', 'kg liquido'],
  carrier: ['transportadora', 'carrier', 'transporter', 'empresa transporte'],
  driver: ['motorista', 'driver', 'condutor'],
  location: ['local', 'location', 'cidade', 'city', 'origem'],
  date: ['data', 'date', 'data embarque', 'shipment date'],
  customerEmail: ['email', 'e-mail', 'cliente email', 'customer email']
};

export function parseTextoEasy(texto: string): Record<string, any> {
  const normalizar = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const resultado: Record<string, any> = {};

  linhas.forEach(linha => {
    // Tenta formato "Campo: Valor" ou "Campo = Valor" ou tabulação
    const separador = linha.includes(':') ? ':' : linha.includes('=') ? '=' : linha.includes('\t') ? '\t' : null;
    if (!separador) return;

    const partes = linha.split(separador);
    const chaveCrua = partes[0].trim();
    const valorCru = partes.slice(1).join(separador).trim();
    if (!chaveCrua || !valorCru) return;

    const chaveNormalizada = normalizar(chaveCrua);

    // Procura nos aliases
    for (const [campo, aliases] of Object.entries(EASY_ALIASES)) {
      const match = aliases.some(alias => {
        const aliasNorm = normalizar(alias);
        return chaveNormalizada === aliasNorm || chaveNormalizada.includes(aliasNorm) || aliasNorm.includes(chaveNormalizada);
      });

      if (match && !resultado[campo]) {
        if (campo === 'quantity' || campo === 'netWeight') {
          const num = parseFloat(valorCru.replace(/\./g, '').replace(',', '.'));
          resultado[campo] = isNaN(num) ? valorCru : num;
        } else if (campo === 'movementType') {
          const normVal = normalizar(valorCru);
          resultado[campo] = normVal.includes('saida') || normVal.includes('exit') ? 'Exit / Saída' : 'Entry / Entrada';
        } else {
          resultado[campo] = valorCru;
        }
        break;
      }
    }
  });

  return resultado;
}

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
    subtitulo: 'Identificação, integridade física externa e liberação de entrada',
    descricao: 'Conferência visual primária na chegada do veículo. Fotos de frente, laterais e placa são mandatórias.',
    dicaFotos: 'Registre fotos da frente com a placa legível, laterais da carreta e do lacre de chegada.',
    temaCor: 'amber',
    itens: [
      { id: 'p_limpo', texto: 'Veículo e carreta estão limpos e sem resíduos contaminantes?', bloqueante: true, orientacao: 'O assoalho deve estar isento de impurezas, odores ou terra.' },
      { id: 'p_estrutura', texto: 'A estrutura física e lona/baú estão em boas condições?', bloqueante: true, orientacao: 'Sem furos na lona, sem ripas quebradas e com travas operacionais.' },
      { id: 'p_forracao', texto: 'O veículo possui forração de proteção adequada?', bloqueante: false, orientacao: 'Se não possuir forração e a operação exigir, marcar como Pendente.' },
      { id: 'p_embarcador', texto: 'A operação possui exigência expressa do embarcador?', bloqueante: false, orientacao: 'Verificar se o cliente do café impôs vistoria prévia.' },
      { id: 'p_documentos', texto: 'CNH do motorista e CRLV do veículo estão regulares?', bloqueante: true, orientacao: 'Conferir documento físico ou CNH digital válida.' }
    ]
  },
  balanca: {
    titulo: 'Checklist da Balança',
    subtitulo: 'Pesagens, conferência de tara, peso bruto e emissão de ticket',
    descricao: 'Controle metrológico obrigatório na entrada e na saída para apuração do peso líquido.',
    dicaFotos: 'Anexe comprovante do ticket de pesagem emitido ou display da balança.',
    temaCor: 'cyan',
    itens: [
      { id: 'b_posicionamento', texto: 'Veículo está 100% posicionado sobre a plataforma da balança?', bloqueante: true, orientacao: 'Nenhuma roda pode estar fora do trilho da balança.' },
      { id: 'b_motorista_fora', texto: 'Motorista desceu da cabine antes da captura do peso?', bloqueante: true, orientacao: 'Procedimento padrão de segurança e pesagem metrológica.' },
      { id: 'b_tara_registrada', texto: 'A tara inicial do veículo foi capturada e gravada no sistema?', bloqueante: true, orientacao: 'Obrigatório para cálculo correto do peso líquido.' },
      { id: 'b_diferenca_peso', texto: 'Variação em relação à NF dentro da tolerância permitida (0,2%)?', bloqueante: false, orientacao: 'Caso extrapole, comunicar a supervisão de logística.' },
      { id: 'b_ticket_impresso', texto: 'Ticket da balança emitido e assinado pelo operador?', bloqueante: false, orientacao: 'Entregar via física ao motorista ou arquivar digitalmente.' }
    ]
  },
  armazem: {
    titulo: 'Checklist do Armazém',
    subtitulo: 'Inspeção interna de contêiner, docas, forração e estufagem',
    descricao: 'Conferência técnica no momento do carregamento ou descarga dentro do armazém LAG.',
    dicaFotos: 'Fotos do contêiner vazio, forração interna instalada, 50% carregado e 100% carregado com lacre.',
    temaCor: 'teal',
    itens: [
      { id: 'a_doca_definida', texto: 'Doca de operação liberada, calçada e sinalizada?', bloqueante: true, orientacao: 'Uso obrigatório de calços nas rodas e trava de segurança.' },
      { id: 'a_inspecao_interna', texto: 'Inspeção interna do contêiner/baú aprovada (sem odores ou furos)?', bloqueante: true, orientacao: 'Teste da luz: fechar as portas para verificar feixes solares.' },
      { id: 'a_forracao_instalada', texto: 'Forração de papelão/kraft ou filme térmico instalada conforme padrão?', bloqueante: true, orientacao: 'Obrigatório para cargas destinadas à exportação.' },
      { id: 'a_estufagem_conferida', texto: 'Quantidade de sacas/big bags conferida com o mapa de carga?', bloqueante: true, orientacao: 'Conferência física de contagem antes do fechamento.' },
      { id: 'a_lacre_aplicado', texto: 'Lacre provisório/definitivo colocado e número verificado?', bloqueante: true, orientacao: 'Digitar o número do lacre no sistema com foto comprobatória.' }
    ]
  },
  qualidade: {
    titulo: 'Checklist da Qualidade',
    subtitulo: 'Amostragem de café, classificação, umidade e laudo QUALILAB',
    descricao: 'Garante que os lotes de café recebidos ou expedidos atendem às especificações técnicas.',
    dicaFotos: 'Foto da amostra coletada na sonda com identificação do lote e resultado do umidímetro.',
    temaCor: 'emerald',
    itens: [
      { id: 'q_amostra_coletada', texto: 'Amostra composta coletada em conformidade com a norma?', bloqueante: true, orientacao: 'Amostragem representativa com furador em camadas distintas.' },
      { id: 'q_umidade_aprovada', texto: 'Teor de umidade dentro da faixa padrão (10,5% a 12,0%)?', bloqueante: true, orientacao: 'Grãos acima de 12,5% são automaticamente bloqueados.' },
      { id: 'q_defeitos_peneira', texto: 'Contagem de defeitos e peneira compatíveis com o contrato?', bloqueante: true, orientacao: 'Classificação física realizada na mesa de prova.' },
      { id: 'q_sem_contaminacao', texto: 'Amostra isenta de grãos ardidos, mofo, terra ou odores estranhos?', bloqueante: true, orientacao: 'Não conformidade impeditiva de descarga imediata.' },
      { id: 'q_laudo_liberado', texto: 'Laudo técnico gerado e assinado pelo classificador?', bloqueante: false, orientacao: 'Registrado no módulo de Classificação do CAPRI NEXUS.' }
    ]
  },
  logistica: {
    titulo: 'Checklist da Logística',
    subtitulo: 'Conferência documental, exigências de embarcador e liberação final',
    descricao: 'Etapa que valida o faturamento, nota fiscal, booking, lacres e gera a liberação para saída do pátio.',
    dicaFotos: 'Anexe cópia da nota fiscal emitida, romaneio assinado ou documento do embarcador.',
    temaCor: 'indigo',
    itens: [
      { id: 'l_nf_emitida', texto: 'Nota fiscal e manifesto eletrônico (MDF-e) emitidos e autorizados?', bloqueante: true, orientacao: 'Conferir chave de acesso no portal da SEFAZ.' },
      { id: 'l_booking_conferido', texto: 'Número do booking e armador conferidos com o porto de destino?', bloqueante: true, orientacao: 'Válido para exportação de contêineres marítimos.' },
      { id: 'l_embarcador_ok', texto: 'Autorização formal do embarcador confirmada (se exigida)?', bloqueante: true, orientacao: 'Liberação expressa do cliente para saída da carga.' },
      { id: 'l_etapas_anteriores', texto: 'Todas as etapas anteriores (Portaria, Balança, Armazém, Qualidade) aprovadas?', bloqueante: true, orientacao: 'Nenhum item bloqueante pode estar pendente.' },
      { id: 'l_canhoto_assinado', texto: 'Canhoto da NF ou romaneio de carga assinado pelo motorista?', bloqueante: false, orientacao: 'Comprovante legal de entrega/saída arquivado na base.' }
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
  }
];

export const INITIAL_DOCS_EMBARQUE_MOCK = [
  {
    id: 'doc_001',
    movementType: 'Exit / Saída' as const,
    contract: 'CTR-2026-CAPRI-089',
    reference: '432693550065',
    booking: '273895306',
    vessel: 'MAERSK JAIPUR',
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
      limpo: true,
      sem_odores: true,
      sem_furos: true,
      forracao_kraft: true,
      sacos_dessecantes: true
    },
    photos: [
      {
        id: 'p1',
        tipo: 'inspecao' as const,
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

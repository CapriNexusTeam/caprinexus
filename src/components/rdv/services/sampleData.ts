import { CompanyPolicy, Expense, MileageRecord, RDVReport, ExtractedReceiptData } from '../types/rdv';

export const DEFAULT_POLICY: CompanyPolicy = {
  maxDailyMeal: 90.0,
  maxHotelDaily: 420.0,
  ratePerKm: 1.35,
  requireFiscalDocAbove: 60.0,
  allowAlcohol: false,
  costCenters: [
    '1010 - Diretoria Comercial',
    '2020 - Engenharia e Suporte Técnico',
    '3030 - Consultoria de Implantação',
    '4040 - Financeiro e Administrativo',
    '5050 - Marketing e Eventos'
  ],
  departments: [
    'Comercial',
    'Operações e TI',
    'Consultoria',
    'Financeiro',
    'Marketing'
  ]
};

// Generates SVG data URL receipts for high fidelity visual previews
export function generateReceiptSvgUrl(title: string, cnpj: string, date: string, items: { desc: string; val: number }[], total: number, docType = 'NFC-e'): string {
  const itemsSvg = items
    .map(
      (it, idx) =>
        `<text x="20" y="${180 + idx * 22}" font-family="monospace" font-size="12" fill="#334155">${it.desc.padEnd(22, '.')} R$ ${it.val.toFixed(2).padStart(8, ' ')}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="480" viewBox="0 0 380 480" style="background:#fffcf2; border:1px solid #cbd5e1; border-radius:6px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
    <rect x="0" y="0" width="380" height="480" fill="#fffdfa"/>
    <line x1="20" y1="20" x2="360" y2="20" stroke="#94a3b8" stroke-dasharray="4,4"/>
    <text x="190" y="50" font-family="sans-serif" font-weight="bold" font-size="15" text-anchor="middle" fill="#0f172a">${title.toUpperCase()}</text>
    <text x="190" y="70" font-family="monospace" font-size="11" text-anchor="middle" fill="#64748b">CNPJ: ${cnpj}</text>
    <text x="190" y="86" font-family="monospace" font-size="11" text-anchor="middle" fill="#64748b">DOCUMENTO AUXILIAR DA ${docType.toUpperCase()}</text>
    <line x1="20" y1="100" x2="360" y2="100" stroke="#cbd5e1"/>
    <text x="20" y="125" font-family="monospace" font-size="12" fill="#334155">DATA/HORA: ${date} 13:22</text>
    <text x="20" y="145" font-family="monospace" font-size="12" fill="#334155">EXTRATO N: 0048291-BR</text>
    <line x1="20" y1="158" x2="360" y2="158" stroke="#cbd5e1"/>
    ${itemsSvg}
    <line x1="20" y1="310" x2="360" y2="310" stroke="#0f172a" stroke-width="1.5"/>
    <text x="20" y="338" font-family="sans-serif" font-weight="bold" font-size="16" fill="#0f172a">TOTAL A PAGAR:</text>
    <text x="360" y="338" font-family="sans-serif" font-weight="bold" font-size="18" text-anchor="end" fill="#0284c7">R$ ${total.toFixed(2)}</text>
    <text x="20" y="365" font-family="monospace" font-size="11" fill="#64748b">FORMA DE PAGTO: CARTÃO DE CRÉDITO</text>
    <text x="20" y="382" font-family="monospace" font-size="11" fill="#64748b">CHAVE DE ACESSO: 3126 1004 8291 0001 5500 1000 0048 2911 8291 8290</text>
    <line x1="20" y1="400" x2="360" y2="400" stroke="#cbd5e1" stroke-dasharray="3,3"/>
    <text x="190" y="430" font-family="sans-serif" font-size="10" text-anchor="middle" fill="#94a3b8">CONSULTE PELA CHAVE DE ACESSO NO PORTAL DA SEFAZ</text>
    <text x="190" y="450" font-family="sans-serif" font-weight="600" font-size="11" text-anchor="middle" fill="#10b981">AUTENTICAÇÃO FISCAL VÁLIDA ✓</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateInternationalReceiptSvgUrl(
  title: string,
  taxIdLabel: string,
  taxIdVal: string,
  date: string,
  items: { desc: string; val: number }[],
  total: number,
  currencySymbol: string,
  docType: string,
  footerNote: string
): string {
  const itemsSvg = items
    .map(
      (it, idx) =>
        `<text x="20" y="${180 + idx * 22}" font-family="monospace" font-size="12" fill="#334155">${it.desc.padEnd(24, '.')} ${currencySymbol} ${it.val.toFixed(2).padStart(8, ' ')}</text>`
    )
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="480" viewBox="0 0 380 480" style="background:#fffcf2; border:1px solid #cbd5e1; border-radius:6px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
    <rect x="0" y="0" width="380" height="480" fill="#fffdfa"/>
    <line x1="20" y1="20" x2="360" y2="20" stroke="#94a3b8" stroke-dasharray="4,4"/>
    <text x="190" y="50" font-family="sans-serif" font-weight="bold" font-size="15" text-anchor="middle" fill="#0f172a">${title.toUpperCase()}</text>
    <text x="190" y="70" font-family="monospace" font-size="11" text-anchor="middle" fill="#64748b">${taxIdLabel}: ${taxIdVal}</text>
    <text x="190" y="86" font-family="monospace" font-size="11" text-anchor="middle" fill="#64748b">${docType.toUpperCase()}</text>
    <line x1="20" y1="100" x2="360" y2="100" stroke="#cbd5e1"/>
    <text x="20" y="125" font-family="monospace" font-size="12" fill="#334155">DATE: ${date} 19:45</text>
    <text x="20" y="145" font-family="monospace" font-size="12" fill="#334155">INVOICE REF: INV-${Math.floor(100000 + Math.random() * 900000)}</text>
    <line x1="20" y1="158" x2="360" y2="158" stroke="#cbd5e1"/>
    ${itemsSvg}
    <line x1="20" y1="310" x2="360" y2="310" stroke="#0f172a" stroke-width="1.5"/>
    <text x="20" y="338" font-family="sans-serif" font-weight="bold" font-size="16" fill="#0f172a">TOTAL AMOUNT:</text>
    <text x="360" y="338" font-family="sans-serif" font-weight="bold" font-size="18" text-anchor="end" fill="#0284c7">${currencySymbol} ${total.toFixed(2)}</text>
    <text x="20" y="365" font-family="monospace" font-size="11" fill="#64748b">PAYMENT METHOD: CORPORATE VISA</text>
    <text x="20" y="382" font-family="monospace" font-size="11" fill="#64748b">STATUS: PAID IN FULL</text>
    <line x1="20" y1="400" x2="360" y2="400" stroke="#cbd5e1" stroke-dasharray="3,3"/>
    <text x="190" y="435" font-family="sans-serif" font-size="11" text-anchor="middle" fill="#64748b">${footerNote}</text>
    <text x="190" y="455" font-family="sans-serif" font-weight="600" font-size="11" text-anchor="middle" fill="#10b981">INTERNATIONAL FISCAL RECEIPT VERIFIED ✓</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}


export const SAMPLE_RDVS: RDVReport[] = [
  {
    id: 'rdv-001',
    code: 'RDV052026',
    title: 'SCAJ 2026',
    destination: 'Ourinhos · Tóquio · Kyoto (Japão)',
    purpose: 'Participação na conferência SCAJ 2026, visitas técnicas a parceiros internacionais e prospecção de fornecedores.',
    employeeName: 'Pedro Alcântara',
    employeeEmail: 'pedro.alcantara@empresa.com.br',
    department: 'Comercial',
    costCenter: '1010 - Diretoria Comercial',
    project: 'SCAJ Internacional 2026',
    departureDate: '2026-10-14',
    returnDate: '2026-10-21',
    status: 'Em Análise',
    advanceAmount: 1200.0,
    createdAt: '2026-10-14T09:00:00Z',
    updatedAt: '2026-10-21T18:30:00Z',
    submittedAt: '2026-10-21T18:30:00Z',
    notes: 'Viagem de representação internacional. Todos os comprovantes fiscais e notas digitalizadas em anexo.',
    history: [
      {
        id: 'hist-1',
        date: '2026-10-14T09:00:00Z',
        user: 'Pedro Alcântara',
        role: 'Colaborador',
        action: 'Criação do Relatório',
        comment: 'RDV aberto com adiantamento aprovado de R$ 1.200,00'
      },
      {
        id: 'hist-2',
        date: '2026-10-21T18:30:00Z',
        user: 'Pedro Alcântara',
        role: 'Colaborador',
        action: 'Submissão para Aprovação',
        previousStatus: 'Rascunho',
        newStatus: 'Em Análise',
        comment: 'Despesas lançadas e conferidas com scanner de OCR.'
      }
    ]
  },
  {
    id: 'rdv-002',
    code: 'RDV-2026-002',
    title: 'Feira Internacional de Tecnologia e Inovação',
    destination: 'São Paulo / SP',
    purpose: 'Participação no congresso e estande institucional no Expo Center Norte.',
    employeeName: 'Mariana Duarte Silva',
    employeeEmail: 'mariana.silva@empresa.com.br',
    department: 'Marketing e Eventos',
    costCenter: '5050 - Marketing e Eventos',
    project: 'Feira Tech Latam 2026',
    departureDate: '2026-10-10',
    returnDate: '2026-10-14',
    status: 'Aprovado',
    advanceAmount: 1800.0,
    createdAt: '2026-10-08T11:00:00Z',
    updatedAt: '2026-10-15T14:20:00Z',
    submittedAt: '2026-10-14T19:00:00Z',
    approvedAt: '2026-10-15T14:20:00Z',
    approvedBy: 'Fernanda Rocha (Gerência Financeira)',
    notes: 'Despesas dentro do teto orçamentário pré-aprovado.',
    history: [
      {
        id: 'hist-3',
        date: '2026-10-08T11:00:00Z',
        user: 'Mariana Silva',
        role: 'Colaborador',
        action: 'Criação do Relatório'
      },
      {
        id: 'hist-4',
        date: '2026-10-14T19:00:00Z',
        user: 'Mariana Silva',
        role: 'Colaborador',
        action: 'Submissão para Aprovação',
        previousStatus: 'Rascunho',
        newStatus: 'Em Análise'
      },
      {
        id: 'hist-5',
        date: '2026-10-15T14:20:00Z',
        user: 'Fernanda Rocha',
        role: 'Gerente Financeira',
        action: 'Aprovação de Despesas',
        previousStatus: 'Em Análise',
        newStatus: 'Aprovado',
        comment: 'Comprovantes conferidos. Encaminhado para lote de pagamento dia 25.'
      }
    ]
  },
  {
    id: 'rdv-003',
    code: 'RDV-2026-003',
    title: 'Implantação de Servidores no Datacenter Filial',
    destination: 'Curitiba / PR',
    purpose: 'Migração de infraestrutura de rede e treinamento da equipe local.',
    employeeName: 'Rodrigo Antunes',
    employeeEmail: 'rodrigo.antunes@empresa.com.br',
    department: 'Operações e TI',
    costCenter: '2020 - Engenharia e Suporte Técnico',
    project: 'Upgrade Infra TI',
    departureDate: '2026-10-22',
    returnDate: '2026-10-25',
    status: 'Rascunho',
    advanceAmount: 800.0,
    createdAt: '2026-10-21T16:00:00Z',
    updatedAt: '2026-10-22T08:30:00Z',
    notes: 'Em andamento durante esta semana.',
    history: [
      {
        id: 'hist-6',
        date: '2026-10-21T16:00:00Z',
        user: 'Rodrigo Antunes',
        role: 'Colaborador',
        action: 'Criação do Relatório'
      }
    ]
  }
];

export const SAMPLE_EXPENSES: Expense[] = [
  {
    id: 'exp-001',
    rdvId: 'rdv-001',
    establishment: 'Restaurante Fogo e Brasa Savassi',
    cnpj: '18.492.102/0001-44',
    receiptNumber: '0048291',
    date: '2026-10-19',
    time: '12:45',
    totalAmount: 84.5,
    category: 'Alimentação',
    paymentMethod: 'Cartão Pessoal',
    isFiscalDocument: true,
    fiscalKey: '31261018492102000144650010000482911002938471',
    items: [
      { id: 'it-1', description: 'Buffet Executivo a Quilo', quantity: 1, unitPrice: 68.0, totalPrice: 68.0 },
      { id: 'it-2', description: 'Suco Natural Laranja 400ml', quantity: 1, unitPrice: 12.0, totalPrice: 12.0 },
      { id: 'it-3', description: 'Café Expresso', quantity: 1, unitPrice: 4.5, totalPrice: 4.5 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Fogo e Brasa Savassi Ltda', '18.492.102/0001-44', '19/10/2026', [
      { desc: 'Buffet Executivo Kg', val: 68.0 },
      { desc: 'Suco Natural Laranja', val: 12.0 },
      { desc: 'Cafe Expresso', val: 4.5 }
    ], 84.5),
    confidence: { overall: 0.98, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.97 },
    policyViolations: [],
    notes: 'Almoço com diretor da parceira de MG',
    createdAt: '2026-10-19T13:30:00Z',
    updatedAt: '2026-10-19T13:30:00Z'
  },
  {
    id: 'exp-002',
    rdvId: 'rdv-001',
    establishment: 'Uber do Brasil Tecnologia Ltda',
    cnpj: '17.895.646/0001-87',
    receiptNumber: 'UBR-948102',
    date: '2026-10-19',
    time: '08:15',
    totalAmount: 67.2,
    category: 'Transporte',
    paymentMethod: 'Cartão Pessoal',
    isFiscalDocument: true,
    items: [
      { id: 'it-4', description: 'Deslocamento Confins Aeroporto -> Savassi BH', quantity: 1, unitPrice: 67.2, totalPrice: 67.2 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Uber do Brasil Tecnologia', '17.895.646/0001-87', '19/10/2026', [
      { desc: 'Viagem Uber Comfort', val: 67.2 }
    ], 67.2, 'NFS-e'),
    confidence: { overall: 0.96, establishment: 0.99, date: 0.98, amount: 0.99, cnpj: 0.92 },
    policyViolations: [],
    notes: 'Transfer aeroporto até o hotel',
    createdAt: '2026-10-19T09:10:00Z',
    updatedAt: '2026-10-19T09:10:00Z'
  },
  {
    id: 'exp-003',
    rdvId: 'rdv-001',
    establishment: 'Hotel Radisson Blu Belo Horizonte',
    cnpj: '04.128.990/0002-15',
    receiptNumber: 'NFS-019284',
    date: '2026-10-21',
    time: '10:00',
    totalAmount: 760.0,
    category: 'Hospedagem',
    paymentMethod: 'Cartão Pessoal',
    isFiscalDocument: true,
    fiscalKey: '31261004128990000215560010000192841004928172',
    items: [
      { id: 'it-5', description: '2 Diárias Quarto Standard Individual', quantity: 2, unitPrice: 380.0, totalPrice: 760.0 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Radisson Blu Hotel BH', '04.128.990/0002-15', '21/10/2026', [
      { desc: 'Diaria Hotel 19/10', val: 380.0 },
      { desc: 'Diaria Hotel 20/10', val: 380.0 }
    ], 760.0, 'NFS-e'),
    confidence: { overall: 0.97, establishment: 0.99, date: 0.97, amount: 0.99, cnpj: 0.95 },
    policyViolations: [],
    notes: 'Check-out realizado na data prevista.',
    createdAt: '2026-10-21T10:15:00Z',
    updatedAt: '2026-10-21T10:15:00Z'
  },
  {
    id: 'exp-004',
    rdvId: 'rdv-001',
    establishment: 'Auto Posto Planalto Ltda',
    cnpj: '22.381.902/0001-19',
    receiptNumber: '0091823',
    date: '2026-10-20',
    time: '19:10',
    totalAmount: 185.0,
    category: 'Combustível',
    paymentMethod: 'Cartão Pessoal',
    isFiscalDocument: true,
    fiscalKey: '31261022381902000119650010000918231003928173',
    items: [
      { id: 'it-6', description: 'Gasolina Comum (30,83 litros)', quantity: 30.83, unitPrice: 6.0, totalPrice: 185.0 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Auto Posto Planalto Ltda', '22.381.902/0001-19', '20/10/2026', [
      { desc: 'Gasolina Comum 30.83L', val: 185.0 }
    ], 185.0, 'NFC-e'),
    confidence: { overall: 0.99, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.99 },
    policyViolations: [],
    notes: 'Abastecimento para visita técnica em Nova Lima/Betim',
    createdAt: '2026-10-20T19:20:00Z',
    updatedAt: '2026-10-20T19:20:00Z'
  },
  {
    id: 'exp-005',
    rdvId: 'rdv-002',
    establishment: 'Novotel Center Norte São Paulo',
    cnpj: '03.891.223/0005-77',
    receiptNumber: 'NF-892102',
    date: '2026-10-14',
    time: '11:30',
    totalAmount: 1240.0,
    category: 'Hospedagem',
    paymentMethod: 'Cartão Corporativo',
    isFiscalDocument: true,
    items: [
      { id: 'it-7', description: '4 Diárias Hospedagem Feira', quantity: 4, unitPrice: 310.0, totalPrice: 1240.0 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Novotel Center Norte SP', '03.891.223/0005-77', '14/10/2026', [
      { desc: 'Diarias Congresso x4', val: 1240.0 }
    ], 1240.0, 'NFS-e'),
    confidence: { overall: 0.98, establishment: 0.98, date: 0.99, amount: 0.99, cnpj: 0.96 },
    createdAt: '2026-10-14T12:00:00Z',
    updatedAt: '2026-10-14T12:00:00Z'
  },
  {
    id: 'exp-006',
    rdvId: 'rdv-002',
    establishment: 'Restaurante Terraço Itália',
    cnpj: '61.428.192/0001-90',
    receiptNumber: '0032918',
    date: '2026-10-12',
    time: '21:00',
    totalAmount: 115.0,
    category: 'Alimentação',
    paymentMethod: 'Cartão Pessoal',
    isFiscalDocument: true,
    items: [
      { id: 'it-8', description: 'Jantar Executivo Risoto de Funghi', quantity: 1, unitPrice: 95.0, totalPrice: 95.0 },
      { id: 'it-9', description: 'Água Mineral San Pellegrino', quantity: 1, unitPrice: 20.0, totalPrice: 20.0 }
    ],
    receiptImageUrl: generateReceiptSvgUrl('Terraco Italia Restaurante', '61.428.192/0001-90', '12/10/2026', [
      { desc: 'Jantar Executivo', val: 95.0 },
      { desc: 'Agua San Pellegrino', val: 20.0 }
    ], 115.0, 'NFC-e'),
    confidence: { overall: 0.95, establishment: 0.98, date: 0.99, amount: 0.99, cnpj: 0.92 },
    policyViolations: ['Excedeu o teto diário de alimentação (R$ 90,00) em R$ 25,00. Justificado por jantar com patrocinadores.'],
    notes: 'Jantar institucional com clientes convidados da feira',
    createdAt: '2026-10-12T22:30:00Z',
    updatedAt: '2026-10-12T22:30:00Z'
  }
];

export const SAMPLE_MILEAGE: MileageRecord[] = [
  {
    id: 'mil-001',
    rdvId: 'rdv-001',
    date: '2026-10-20',
    origin: 'Hotel Savassi (BH)',
    destination: 'Distrito Industrial Betim e Nova Lima',
    purpose: 'Visita às fábricas e unidades industriais clientes',
    startKm: 42150,
    endKm: 42245,
    distanceKm: 95,
    ratePerKm: 1.35,
    totalAmount: 128.25,
    notes: 'Veículo próprio do colaborador'
  }
];

export interface PresetSampleReceipt {
  id: string;
  name: string;
  description: string;
  category: string;
  total: number;
  imageUrl: string;
  mockData: ExtractedReceiptData;
}

export const PRESET_SAMPLE_RECEIPTS: PresetSampleReceipt[] = [
  {
    id: 'sample-restaurante',
    name: 'Nota Fiscal NFC-e Restaurante Mineiro',
    description: 'Almoço executivo em restaurante (Alimentação)',
    category: 'Alimentação',
    total: 78.9,
    imageUrl: generateReceiptSvgUrl('Restaurante Rancho da Serra', '24.918.204/0001-92', '22/10/2026', [
      { desc: 'Prato Feito Especial', val: 59.9 },
      { desc: 'Suco de Maracuja 500ml', val: 14.0 },
      { desc: 'Cafe Expresso Duplo', val: 5.0 }
    ], 78.9),
    mockData: {
      establishment: 'Restaurante Rancho da Serra Ltda',
      cnpj: '24.918.204/0001-92',
      receiptNumber: '0094182',
      date: '2026-10-22',
      time: '13:10',
      totalAmount: 78.9,
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      fiscalKey: '31261024918204000192650010000941821004819283',
      items: [
        { id: '1', description: 'Prato Feito Especial', quantity: 1, unitPrice: 59.9, totalPrice: 59.9 },
        { id: '2', description: 'Suco de Maracujá 500ml', quantity: 1, unitPrice: 14.0, totalPrice: 14.0 },
        { id: '3', description: 'Café Expresso Duplo', quantity: 1, unitPrice: 5.0, totalPrice: 5.0 }
      ],
      confidence: { overall: 0.98, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.96 },
      notes: 'Nota fiscal eletrônica legível, sem restrições ou rasuras.'
    }
  },
  {
    id: 'sample-posto',
    name: 'Nota Fiscal Posto Combustível',
    description: 'Abastecimento de etanol/gasolina (Combustível)',
    category: 'Combustível',
    total: 210.0,
    imageUrl: generateReceiptSvgUrl('Posto BR Petrobras Rodovia', '03.819.012/0003-88', '22/10/2026', [
      { desc: 'Gasolina Grid 35L', val: 210.0 }
    ], 210.0),
    mockData: {
      establishment: 'Auto Posto Petrobras das Rodovias S/A',
      cnpj: '03.819.012/0003-88',
      receiptNumber: '081294',
      date: '2026-10-22',
      time: '17:40',
      totalAmount: 210.0,
      category: 'Combustível',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      fiscalKey: '35261003819012000388650010000812941009182736',
      items: [
        { id: '1', description: 'Gasolina Grid Comum (35,00L)', quantity: 35.0, unitPrice: 6.0, totalPrice: 210.0 }
      ],
      confidence: { overall: 0.99, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.98 },
      notes: 'Nota fiscal com chave SEFAZ verificada.'
    }
  },
  {
    id: 'sample-uber',
    name: 'Recibo Eletrônico de Transporte / Táxi',
    description: 'Deslocamento aeroporto até cliente (Transporte)',
    category: 'Transporte',
    total: 54.3,
    imageUrl: generateReceiptSvgUrl('Uber do Brasil Tecnologia', '17.895.646/0001-87', '22/10/2026', [
      { desc: 'Corrida Aeroporto Santos Dumont', val: 54.3 }
    ], 54.3, 'NFS-e'),
    mockData: {
      establishment: 'Uber do Brasil Tecnologia Ltda',
      cnpj: '17.895.646/0001-87',
      receiptNumber: 'UBR-883910',
      date: '2026-10-22',
      time: '09:25',
      totalAmount: 54.3,
      category: 'Transporte',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      fiscalKey: '',
      items: [
        { id: '1', description: 'Deslocamento UberX SDU -> Centro Empresarial', quantity: 1, unitPrice: 54.3, totalPrice: 54.3 }
      ],
      confidence: { overall: 0.97, establishment: 0.99, date: 0.98, amount: 0.99, cnpj: 0.93 },
      notes: 'Comprovante eletrônico com rota e horário identificados.'
    }
  },
  {
    id: 'sample-hotel',
    name: 'NFS-e Hospedagem Executiva',
    description: 'Diária de hotel com café da manhã (Hospedagem)',
    category: 'Hospedagem',
    total: 340.0,
    imageUrl: generateReceiptSvgUrl('Hotel Bristol Golden Plaza', '12.839.102/0001-50', '22/10/2026', [
      { desc: '1 Diaria Apartamento Luxo', val: 340.0 }
    ], 340.0, 'NFS-e'),
    mockData: {
      establishment: 'Hotel Bristol Golden Plaza',
      cnpj: '12.839.102/0001-50',
      receiptNumber: 'NFS-049182',
      date: '2026-10-22',
      time: '11:00',
      totalAmount: 340.0,
      category: 'Hospedagem',
      paymentMethod: 'Cartão Corporativo',
      isFiscalDocument: true,
      fiscalKey: '33261012839102000150560010000491821008273619',
      items: [
        { id: '1', description: 'Diária Single com Café da Manhã', quantity: 1, unitPrice: 340.0, totalPrice: 340.0 }
      ],
      confidence: { overall: 0.98, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.96 },
      notes: 'Dentro do limite corporativo de hospedagem (R$ 420/dia).'
    }
  },
  {
    id: 'sample-intl-usd',
    name: 'Invoice Internacional (USD) - EUA',
    description: 'Diária executiva Marriott San Francisco (Hospedagem)',
    category: 'Hospedagem',
    total: 185.0,
    imageUrl: generateInternationalReceiptSvgUrl(
      'Marriott Marquis San Francisco',
      'Tax ID / EIN',
      '94-2819021',
      '10/22/2026',
      [
        { desc: 'Deluxe Guest Room', val: 165.0 },
        { desc: 'City Occupancy Tax', val: 20.0 }
      ],
      185.0,
      '$',
      'US Commercial Lodging Invoice',
      'MARRIOTT SAN FRANCISCO · CALIFORNIA, USA'
    ),
    mockData: {
      establishment: 'Marriott Marquis San Francisco LLC',
      cnpj: '94-2819021',
      taxId: '94-2819021',
      receiptNumber: 'INV-US-99182',
      date: '2026-10-22',
      time: '10:30',
      totalAmount: 185.0,
      currency: 'USD',
      originalAmount: 185.0,
      category: 'Hospedagem',
      paymentMethod: 'Cartão Corporativo',
      isFiscalDocument: true,
      fiscalKey: '',
      items: [
        { id: '1', description: 'Deluxe Guest Room (1 Night)', quantity: 1, unitPrice: 165.0, totalPrice: 165.0 },
        { id: '2', description: 'City Tourism & Occupancy Tax', quantity: 1, unitPrice: 20.0, totalPrice: 20.0 }
      ],
      confidence: { overall: 0.99, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.95 },
      notes: 'Nota internacional em Dólares (USD). Validada com Tax ID do estado da Califórnia.',
      detectedLanguage: 'en'
    }
  },
  {
    id: 'sample-intl-eur',
    name: 'Factura Restaurante (EUR) - Espanha',
    description: 'Jantar executivo de negócios em Madri (Alimentação)',
    category: 'Alimentação',
    total: 74.5,
    imageUrl: generateInternationalReceiptSvgUrl(
      'Restaurante Botin Plaza Mayor',
      'CIF / NIF',
      'ES-B84729104',
      '22/10/2026',
      [
        { desc: 'Menu Ejecutivo Asador', val: 58.0 },
        { desc: 'Agua Mineral y Cafe', val: 9.0 },
        { desc: 'IVA Discriminado (10%)', val: 7.5 }
      ],
      74.5,
      '€',
      'Factura Simplificada Española',
      'PLAZA MAYOR · MADRID, ESPAÑA'
    ),
    mockData: {
      establishment: 'Restaurante Botin Plaza Mayor S.L.',
      cnpj: 'ES-B84729104',
      taxId: 'ES-B84729104',
      receiptNumber: 'FAC-ES-38291',
      date: '2026-10-22',
      time: '21:15',
      totalAmount: 74.5,
      currency: 'EUR',
      originalAmount: 74.5,
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      isFiscalDocument: true,
      fiscalKey: '',
      items: [
        { id: '1', description: 'Menú Ejecutivo Asador Tradicional', quantity: 1, unitPrice: 58.0, totalPrice: 58.0 },
        { id: '2', description: 'Agua Mineral e Café', quantity: 1, unitPrice: 9.0, totalPrice: 9.0 },
        { id: '3', description: 'IVA Discriminado (10%)', quantity: 1, unitPrice: 7.5, totalPrice: 7.5 }
      ],
      confidence: { overall: 0.98, establishment: 0.99, date: 0.99, amount: 0.99, cnpj: 0.96 },
      notes: 'Factura europea en Euros (€) con desglose de IVA y CIF verificado.',
      detectedLanguage: 'es'
    }
  }
];


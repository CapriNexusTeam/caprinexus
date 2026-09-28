import {
  ThirdPartyMovement,
  RebeneficioMachineInfo,
  DocumentRevisionF057
} from './types';

export const REBENEFICIO_MACHINES: RebeneficioMachineInfo[] = [
  { code: 'PL', name: 'Pré-Limpeza', description: 'Remoção de impurezas grossas, palhas e torrões' },
  { code: 'SDP', name: 'Separador de Pedras', description: 'Classificação gravimétrica para eliminação de pedras e metais' },
  { code: 'CLASS', name: 'Classificador', description: 'Peneiramento e separação por granulometria (peneiras 14 a 19+)' },
  { code: 'MESA', name: 'Mesa Densimétrica', description: 'Separação de grãos leves, chochos, conchas e brocados' },
  { code: 'SEL', name: 'Selecionadora Eletrônica', description: 'Classificação óptica/colorimétrica por câmera bicromática' }
];

export const INITIAL_THIRD_PARTY_MOVEMENTS: ThirdPartyMovement[] = [];

export const INITIAL_F057_REVISIONS: DocumentRevisionF057[] = [
  {
    rev: 'Rev.00',
    date: '17/02/2026',
    item: 'Emissão Inicial',
    description: 'Criação do Livro de Controle de Movimentação de Café de Terceiros (F_057), unificando rastreamento de entrada (ENT), pilha simples (PS), saída/embarque (SD) e fluxo detalhado de máquinas de rebenefício (PL, SDP, CLASS, MESA, SEL) para clientes como Capal e Eisa.',
    responsible: 'Operações & Armazém / SGQ Capricornio Coffees'
  },
  {
    rev: 'Rev.01',
    date: '26/08/2026',
    item: 'Padronização do Código & Auditoria',
    description: 'Uniformização do código documental F_057 em todas as abas (corrigindo inconsistência histórica de numeração), inclusão de sinalização visual de lançamentos incompletos e módulo de extrato de faturamento por cliente.',
    responsible: 'Gestão da Qualidade & Armazém'
  }
];

export const DEFAULT_CLIENTS = ['Capal', 'Eisa', 'Outro'];

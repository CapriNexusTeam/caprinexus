export type ThirdPartyServiceType = 'Recebimento' | 'Rebenefício' | 'Pilha Simples' | 'Embarque';

export type ThirdPartySector = 'Recebimento' | 'Rebenefício' | 'Expedição';

export interface ThirdPartyMovement {
  id: string;
  lineIndex: number;
  date: string; // YYYY-MM-DD
  client: string; // ex: 'Capal', 'Eisa', etc.
  guiaLote: string; // ex: '23/039/26', 'NF 4892'
  service: ThirdPartyServiceType;
  qtdSacas: number;
  
  // Colunas calculadas ENT, PS, SD
  entradaQtd: number | null; // =IF(service="Recebimento", qtd, null)
  pilhaSimplesQtd: number | null; // =IF(service="Pilha Simples", qtd, null)
  saidaEmbarqueQtd: number | null; // =IF(service="Embarque", qtd, null)
  
  // Colunas de Rebenefício (máquinas J-N)
  pl: number | null; // Pré-Limpeza
  sdp: number | null; // Separador de Pedras
  class: number | null; // Classificador
  mesa: number | null; // Mesa Densimétrica
  sel: number | null; // Selecionadora Eletrônica

  // Auditoria de preenchimento
  incompleteWarning?: boolean;
  notes?: string;
  sector: ThirdPartySector;
  createdAt?: string;
  updatedAt?: string;
}

export interface RebeneficioMachineInfo {
  code: 'PL' | 'SDP' | 'CLASS' | 'MESA' | 'SEL';
  name: string;
  description: string;
  iconName?: string;
}

export interface DocumentRevisionF057 {
  rev: string;
  date: string;
  item: string;
  description: string;
  responsible: string;
}

export interface ClientMovementSummary {
  client: string;
  totalRecebido: number;
  totalRebeneficiado: number;
  totalPilhaSimples: number;
  totalEmbarcado: number;
  saldoAtualSacas: number;
  totalPL: number;
  totalSDP: number;
  totalCLASS: number;
  totalMESA: number;
  totalSEL: number;
  totalLotes: number;
  lotesIncompletosCount: number;
}

export type AssetStatus = 'ATIVO' | 'EM_MANUTENCAO' | 'PARADO' | 'SOBRESSALENTE' | 'INATIVO' | 'DESATIVADO' | 'BAIXADO';

export type MacroArea = 
  | 'ACESSO_LOGISTICA'
  | 'ADMINISTRATIVO'
  | 'QUALIDADE_LAB'
  | 'ARMAZEM_EXPEDICAO'
  | 'REBENEFICIO'
  | 'RECEBIMENTO'
  | 'MANUTENCAO_OFICINA'
  | 'SALA_COMPRESSORES'
  | (string & {});

export interface SetorPatrimonial {
  id: string;
  nome: string; // Ex: "Recebimento e Limpeza", "Torrefação"
  unidade: string; // Ex: "Matriz Capricornio"
  codigo: string; // Ex: "REC", "TOR", "REB"
  descricao?: string;
  cor?: string; // Cor temática (emerald, blue, amber, purple, rose, cyan, slate, stone)
  icone?: string; // Nome do ícone visual (Warehouse, Building2, Factory, Boxes, Coffee, Download, Truck, Wrench, FlaskConical, Gauge, Cog, Scale, Flame, Layers)
  ambientes: string[]; // Lista de salas e ambientes do setor
  criadoEm?: string;
  atualizadoEm?: string;
}

export type AssetCategory = 
  | 'MAQUINA'
  | 'EQUIPAMENTO_INDUSTRIAL'
  | 'FERRAMENTA_OFICINA'
  | 'VEICULO'
  | 'COMPUTADOR'
  | 'IMPRESSORA'
  | 'TI_ESCRITORIO'
  | 'EQUIPAMENTO_LAB'
  | 'COMPRESSOR_AR'
  | 'COMPRESSOR_UTILIDADES'
  | 'EMPILHADEIRA_VEICULO'
  | 'MOTOR_MAQUINA'
  | 'ELEVADOR'
  | 'MOTOR_ELEVADOR'
  | 'CAIXA_ESTEIRA'
  | 'INFRAESTRUTURA_PREDIAL'
  | 'OUTROS';

export type VoltageOption = '110V' | '220V' | '380V' | '440V' | 'TRIFÁSICO 380V' | 'BIVOLT' | 'N/A';

export interface AssetMovement {
  id: string;
  data: string; // ISO string ou YYYY-MM-DD
  origemSetor?: string;
  destinoSetor: string;
  origemSala?: string;
  destinoSala: string;
  origemResponsavel?: string;
  destinoResponsavel: string;
  motivo: string;
  usuarioRegistro?: string;
}

export interface AssetDocument {
  id: string;
  tipo: 'NOTA_FISCAL' | 'MANUAL' | 'CERTIFICADO' | 'GARANTIA' | 'LAUDO' | 'OUTRO';
  titulo: string;
  numeroDoc?: string;
  dataEmissao?: string;
  dataValidade?: string;
  url?: string;
  observacoes?: string;
}

export interface AssetTimelineEvent {
  id: string;
  data: string;
  tipo: 'CRIACAO' | 'MANUTENCAO_INICIO' | 'MANUTENCAO_FIM' | 'PECA_UTILIZADA' | 'MOVIMENTACAO' | 'CALIBRACAO' | 'STATUS_CHANGE' | 'DOCUMENTO';
  titulo: string;
  descricao: string;
  autor?: string;
  badge?: string;
  osId?: number;
}

export interface AssetRecord {
  id: string; // Internal unique ID or TAG
  tag: string; // Official TAG code (e.g. M-EXP-01, MOT-REB-04)
  description: string; // Descrição do bem / equipamento
  manufacturer: string; // Fabricante (Pinhalense, WEG, etc.)
  model: string; // Modelo
  serialNumber: string; // Nº de Série
  macroArea: MacroArea; // Macro área
  room: string; // Sala / Ambiente físico específico (ex: Portaria, Sala de Torra, Rebenefício - Linha 1)
  category: AssetCategory; // Categoria técnica
  tipo?: string; // Tipo geral (Máquina, Equipamento, Ferramenta, Veículo, TI, etc.)
  responsavel?: string; // Responsável / Custodiante do ativo
  unidade?: string; // Unidade física (ex: Matriz, Armazém 1)
  setor?: string; // Setor / Departamento operacional
  parentEquipment?: string; // TAG ou Nome do equipamento pai (para motores, redutores, etc.)
  voltage: VoltageOption; // Tensão (V)
  power?: string; // Potência em CV, HP ou kW (ex: 5 CV, 15 kW)
  rpm?: number | string; // Rotação por minuto
  manufactureYear?: string | number; // Ano de fabricação
  installationDate?: string; // Data de instalação (YYYY-MM-DD)
  warrantyExpiry?: string; // Prazo de garantia (YYYY-MM-DD ou "Expirada" / "Vitalícia")
  // Aquisição
  dataAquisicao?: string;
  fornecedor?: string;
  notaFiscal?: string;
  garantiaMeses?: number;
  dataFimGarantia?: string;
  especificacoes?: string;
  status: AssetStatus;
  notes?: string;
  qrCodeUrl?: string;
  acquisitionValue?: number;
  lastMaintenanceDate?: string;
  nextMaintenanceDate?: string;
  criticality?: 'ALTA' | 'MEDIA' | 'BAIXA';
  // Calibration & Technical Compliance
  dataUltimaCalibracao?: string;
  dataProximaCalibracao?: string;
  certificadoCalibracao?: string;
  necessitaCalibracao?: boolean;
  // Maintenance & Almoxarifado History Linkage
  custoTotalManutencaoAcumulado?: number;
  totalOsRealizadas?: number;
  historicoOsIds?: number[];
  // Rastreabilidade Avançada
  movimentacoes?: AssetMovement[];
  documentos?: AssetDocument[];
  historicoEventos?: AssetTimelineEvent[];
  // Specific to Deactivated
  deactivationDate?: string;
  deactivationReason?: string;
  destination?: 'DESCARTE' | 'VENDA' | 'SUCATA_PEÇAS' | 'ARMAZEM_INSERVIVEIS' | 'A_DEFINIR';
  isUndefinedTag?: boolean; // For Block 2 of deactivated items ("a definir")
  is_test?: boolean;
}

export interface PlantRoom {
  id: string;
  name: string;
  macroArea: MacroArea;
  code: string;
  description?: string;
  floor?: string;
  hasSubCategories?: boolean; // True for big production areas with 5 subcategories
}

export interface DocumentRevision {
  id?: string;
  revision: number;
  date: string;
  description: string;
  author: string;
  approver: string;
  status: 'VIGENTE' | 'HISTÓRICO' | 'EM_REVISÃO';
  notes?: string;
}

export interface AreaSummaryHub {
  macroArea: MacroArea;
  title: string;
  tagPrefix: string;
  roomsCount: number;
  totalAssetsReal: number;
  activeAssets: number;
  motorsCount: number;
  totalPowerCV: number;
  rooms: {
    roomName: string;
    roomTag: string;
    assetsCount: number;
    subCategories?: {
      maquinas: number;
      motoresMaquinas: number;
      elevadores: number;
      motoresElevadores: number;
      caixasEsteiras: number;
    };
  }[];
}

export interface SubCategory {
  id: string;
  name: string;
  macroArea: string;
  code: string;
  hasSubCategories?: boolean;
}

export type FogTab = 'calendario' | 'armadilhas' | 'laudos';

export type FogMethod = 
  | 'TERMONEBULIZAÇÃO (FOG A QUENTE)'
  | 'NEBULIZAÇÃO UBV (A FRIO)'
  | 'PULVERIZAÇÃO RESIDUAL'
  | 'EXPURGO / FUMIGAÇÃO COM FOSFINA';

export type FogServiceType = 
  | 'Dedetização — Armazém e Portaria'
  | 'Dedetização — Escritório'
  | 'FOG — Armazém (Termonebulização)'
  | 'Dedetização Escritório & Fog Armazém'
  | 'FOG / Termonebulização — Armazém';

export interface FogApplication {
  id: string;
  data: string; // YYYY-MM-DD
  mes: number; // 1 a 12
  ano: number;
  tipoServico?: FogServiceType;
  galpaoSetor?: string;
  volumeM3?: number;
  metodo?: FogMethod;
  produtoQuimico?: string;
  loteProduto?: string;
  validadeProduto?: string;
  registroMapa?: string;
  dosagem?: string;
  volumeCaldaLitros?: number;
  carreador?: string; // ex: Óleo Mineral Agrícola
  responsavelTecnico?: string;
  aplicador?: string;
  empresaExecutora?: string;
  status: 'REALIZADO' | 'AGENDADO' | 'PENDENTE' | 'CANCELADO';
  tempoVedacaoHoras?: number;
  tempoExaustaoHoras?: number;
  horaInicio?: string;
  horaTermino?: string;
  horaReentrada?: string;
  temperaturaC?: number;
  umidadeRelativa?: number;
  eficaciaAvaliada?: number; // %
  observacoes?: string;
  ordemServico?: string;
  dataRealizacao?: string;
}

export interface FogPestTrap {
  id: string;
  codigo: string;
  local: string;
  tipo: 'FEROMÔNIO (Araecerus)' | 'LUMINOSA UV' | 'ADESIVA';
  pragaAlvo: string;
  contagemInsetos: number;
  limiteAlerta: number;
  ultimaChecagem: string;
  status: 'NORMAL' | 'ALERTA' | 'CRÍTICO';
}

export interface FogSector {
  id: string;
  nome: string;
  volumeM3: number;
  areaM2: number;
  frequenciaDias: number;
  responsavel: string;
  ultimaAplicacao?: string;
  proximaAplicacao?: string;
}

export const FOG_DOCUMENT_CODE = "POP-AG-008";
export const FOG_DOCUMENT_REV = "Rev.04 – 2026";
export const FOG_DOCUMENT_TITLE = "CRONOGRAMA MESTRE DE TERMONEBULIZAÇÃO & DESINFESTAÇÃO (FOG)";

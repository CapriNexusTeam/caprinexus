export type SetorArmazem =
  | 'Mercado Interno'
  | 'Exportação'
  | 'Embalagem'
  | 'Expedição'
  | 'Rebenefício'
  | 'Estoque'
  | 'Recebimento'
  | 'Pulmão'
  | 'Não Conformidade'
  | 'Café Certificado';

export type MacroareaArmazem =
  | 'Armazém Principal'
  | 'Bloco 1'
  | 'Bloco 2'
  | 'Área de Apoio'
  | 'Zona Segregada'
  | 'Área de Trânsito';

export type TecnologiaArmazenagem = 'Pallet' | 'Bag' | 'Apoio';

export type StatusOcupacao = 'Normal' | 'Atenção' | 'Crítico' | 'Vazio' | 'Apoio';

export type TipoMovimentacao = 'Entrada' | 'Saída' | 'Transferência';

export type TipoEmbalagem = 'Saca 60kg' | 'Saca 30kg' | 'Big Bag 1500kg' | 'Apoio/Outros';

export interface ParametrosConfig {
  cenarioPallet: '60kg' | '30kg';
  sacasPorPallet60kg: number; // 22
  pesoPallet60kg: number; // 1320 kg
  sacasPorPallet30kg: number; // 25
  pesoPallet30kg: number; // 750 kg
  bagsPorQuadrado: number; // 3
  pesoPorBagKg: number; // 1500 kg
  limiteAtencaoPercent: number; // 80%
  limiteCriticoPercent: number; // 95%
  capacidadeArmazenagemSacasTotal: number; // 750.000 sacas 60kg
  capacidadeDescargaDiariaSacas: number; // 8.000 sacas/dia
  capacidadeCargaDiariaSacas: number; // 8.000 sacas/dia
  capacidadeServicoMaquinaSacasDia: number; // 3.500 sacas/dia
}

export interface RuaArmazem {
  id: string;
  codigo: string; // Ex: "RUA-001", "RUA-A", "E01"
  macroarea: MacroareaArmazem;
  setor: SetorArmazem;
  blocoFaixa: string; // Ex: "Faixa A", "Bloco 1", "Bloco 2", "Apoio"
  rua: string; // Ex: "Rua 01", "Rua A", "E01"
  tecnologia: TecnologiaArmazenagem;
  quadrados: number; // Qtd de quadrados demarcados no piso
  unidPorQuadrado: number; // Unidades (Pallet ou Bag) por quadrado
  capacidadeUnidades: number; // Total unidades cabíveis
  unidadesOcupadas: number; // Input do usuário
  loteAtual?: string;
  tipoCafe?: string;
  observacao?: string;
}

export interface RuaCalculada extends RuaArmazem {
  capacidadeKg: number;
  capacidadeTon: number;
  pesoOcupadoKg: number;
  pesoOcupadoTon: number;
  unidadesLivres: number;
  ocupacaoPercent: number;
  status: StatusOcupacao;
}

export interface ResumoSetorCalculado {
  setor: SetorArmazem;
  tecnologiaPrincipal: TecnologiaArmazenagem;
  totalRuas: number;
  totalQuadrados: number;
  capacidadeUnidades: number;
  unidadesOcupadas: number;
  unidadesLivres: number;
  capacidadeTon: number;
  ocupadoTon: number;
  livreTon: number;
  ocupacaoPercent: number;
  statusGeral: StatusOcupacao;
}

export interface MovimentacaoArmazem {
  id: string;
  data: string; // YYYY-MM-DD
  hora: string; // HH:mm
  tipo: TipoMovimentacao;
  codigoRua: string;
  rua: string;
  setor: SetorArmazem;
  lote: string;
  tipoCafe?: string;
  unidade: TipoEmbalagem;
  quantidade: number;
  origem: string;
  destino: string;
  responsavel: string;
  observacao?: string;
  dataRegistro: string;
}

export type AcessoChecklistLogistica =
  | 'recebimento_patio'
  | 'armazem_lag'
  | 'expedicao'
  | 'supervisao';

export interface ChecklistOperacionalLogistica {
  id: string;
  acesso: AcessoChecklistLogistica;
  data: string;
  responsavel: string;
  itens: Record<string, boolean>;
  observacao?: string;
  criadoEm: string;
}

export type StatusOperacaoPatio = 'Agendado' | 'Aguardando' | 'Em operação' | 'Finalizado';

export interface OperacaoPatio {
  id: string;
  data: string;
  horario: string;
  placa: string;
  motorista: string;
  operacao: 'Recebimento' | 'Expedição';
  doca: string;
  status: StatusOperacaoPatio;
  carga?: string;
  observacao?: string;
  criadoEm: string;
}

// Dados do Quadro LAG (Logística do Armazém - Anexo)
export interface PrevisaoDiariaLAG {
  dataAtualizacao: string; // Ex: "26/08/2026 15:01"
  dataOntem: string; // "29/06/23" ou "25/08/26"
  dataHoje: string; // "26/08/26"
  dataAmanha: string; // "03/07/23" ou "27/08/26"
  
  armazenagem: {
    capacidadeTotalSacas: number; // 750.000
    ontem: number; // 176.733
    hoje: number; // 171.006
    amanha: number; // 169.537
    emPercent: number; // 22.80%
  };
  
  descargas: {
    capacidadeDiariaSacas: number; // 8.000
    ontem: number; // 6.307
    hoje: number; // 988
    amanha: number; // 1.004
    emPercent: number; // 12.35%
  };
  
  cargas: {
    capacidadeDiariaSacas: number; // 8.000
    ontem: number; // 12.034 (alerta/vermelho)
    hoje: number; // 2.457
    amanha: number; // 600
    emPercent: number; // 30.71%
  };
  
  servicosMaquina: {
    capacidadeDiariaSacas: number; // 3.500
    ontemVolumes: number; // 13.974
    ontemDias: number; // 4
    hojeVolumes: number; // 12.647
    hojeDias: number; // 4
  };
}

export interface DiaMovimentacaoMes {
  diaSemana: string; // "Segunda", "Terça", etc.
  dataLabel: string; // "26/jun", "27/jun", etc.
  descarga: number;
  carga: number;
}

export interface SemanaMovimentacaoMes {
  numeroSemana: number;
  periodoLabel: string;
  dias: DiaMovimentacaoMes[];
  totalDescargaSemana: number;
  totalCargaSemana: number;
}

export type QuadroLagData = PrevisaoDiariaLAG;

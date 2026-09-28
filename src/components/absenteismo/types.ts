export type Genero = 'Homem' | 'Mulher';
export type Departamento = 'Separação' | 'Cartonagem' | 'Montagem' | 'Envase';
export type TipoMaoDeObra = 'Direto' | 'Indireto';
export type Turno = '1' | '2';
export type Atendimento =
  | 'Convênio'
  | 'Particular'
  | 'Médico'
  | 'Odontológico'
  | 'Falta sem Justificativa'
  | 'Atraso'
  | 'Declaração de Horas';

export type MotivoAusencia =
  | 'Atestado'
  | 'Atrasos Justificados'
  | 'Atrasos não Justificados'
  | 'Faltas Justificadas'
  | 'Faltas não Justificadas'
  | 'Acompanhamento'
  | 'Trânsito'
  | 'Odontológico'
  | 'Saída Antecipada';

export interface AbsenceRecord {
  id: string;
  turno: Turno;
  colaborador: string;
  genero?: Genero;
  departamento: Departamento | string;
  tipo?: TipoMaoDeObra;
  data: string; // YYYY-MM-DD
  diaSemana: string; // Seg, Ter, Qua, Qui, Sex, Sáb, Dom
  semanaIso: string; // e.g. "W26"
  mes: string; // Jan, Fev, Mar, Abr, Mai, Jun, Jul, Ago, Set, Out, Nov, Dez
  ano: number; // 2016 to 2026
  motivo: MotivoAusencia;
  atendimento: Atendimento;
  horario?: string; // Intervalo (ex: "07:00 - 15:00", "08:00 - 10:00")
  horasPerdidas: number; // Fração do dia ou horas (ex: 8.0, 2.5, 4.0)
  observacoes?: string;
}

export interface ApoioColaborador {
  id: string;
  nome: string;
  genero: Genero;
  departamento: Departamento;
  tipo: TipoMaoDeObra;
  turno: Turno;
  ativo: boolean;
}

export interface ApoioDepartamento {
  id: string;
  nome: Departamento;
  descricao: string;
  gestor?: string;
}

export interface ApoioMotivo {
  id: string;
  nome: MotivoAusencia;
  categoria: 'Saúde' | 'Pontualidade' | 'Falta' | 'Outros';
  justificado: boolean;
}

export interface SlicerFilters {
  ano: number | 'TODOS';
  mes: string | 'TODOS';
  genero: Genero | 'TODOS';
  departamento: Departamento | 'TODOS';
  motivo: MotivoAusencia | 'TODOS';
  tipo?: TipoMaoDeObra | 'TODOS';
  turno?: Turno | 'TODOS';
}

export type SlicerState = SlicerFilters;

// --- GESTÃO DE FÉRIAS E DESLIGAMENTOS DO ARMAZÉM ---

export type SetorArmazem =
  | 'Armazém'
  | 'Rebenefício'
  | 'Expedição'
  | 'Recebimento'
  | 'Manutenção'
  | 'Embalagem';

export interface FeriasRecord {
  id: string;
  colaborador: string;
  setor: SetorArmazem;
  admissao: string; // YYYY-MM-DD
  mesProgramado: string; // e.g. "Fevereiro", "Março", "A DEFINIR"
  inicioFerias?: string; // YYYY-MM-DD
  retorno20Dias?: string; // YYYY-MM-DD (Inicio + 20)
  retorno30Dias?: string; // YYYY-MM-DD (Inicio + 30)
  diasGozados: 20 | 30;
  abonoPecuniario: boolean; // Venda de 10 dias
  status: 'Programado' | 'Em Andamento' | 'Concluído' | 'A Definir';
  aprovadoAviso: boolean; // Flag para documento formal
  
  // Vencimento de Experiência (se aplicável)
  primeiraExperiencia?: string; // 45 dias
  segundaExperiencia?: string; // 90 dias
  alertaExperiencia?: boolean;
}

export interface ExFuncionarioRecord {
  id: string;
  colaborador: string;
  funcao: string;
  setor: SetorArmazem;
  admissao: string; // YYYY-MM-DD
  saida: string; // YYYY-MM-DD
  turno: Turno;
  tipoDesligamento: 'Demitido' | 'Pedido de Demissão' | 'Acordo' | 'Término de Contrato';
  motivoReal: string;
  tempoEmpresaAnos?: number;
  tempoEmpresaMeses?: number;
  tempoEmpresaDias?: number;
}

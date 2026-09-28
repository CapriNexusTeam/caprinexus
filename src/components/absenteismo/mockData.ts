import {
  AbsenceRecord,
  ApoioColaborador,
  ApoioDepartamento,
  ApoioMotivo,
  FeriasRecord,
  ExFuncionarioRecord,
  Genero,
  Departamento,
  TipoMaoDeObra,
  MotivoAusencia,
  Atendimento,
  Turno
} from './types';

export const APOIO_COLABORADORES: ApoioColaborador[] = [];

export const APOIO_DEPARTAMENTOS: ApoioDepartamento[] = [
  { id: 'D01', nome: 'Separação', descricao: 'Picking, triagem e separação de lotes de armazém' },
  { id: 'D02', nome: 'Cartonagem', descricao: 'Montagem de caixas e embalagens secundárias' },
  { id: 'D03', nome: 'Montagem', descricao: 'Montagem de paletes, kits e unitização' },
  { id: 'D04', nome: 'Envase', descricao: 'Ensacamento, envase e costura de sacarias' }
];

export const APOIO_MOTIVOS: ApoioMotivo[] = [
  { id: 'M01', nome: 'Atestado', categoria: 'Saúde', justificado: true },
  { id: 'M02', nome: 'Atrasos Justificados', categoria: 'Pontualidade', justificado: true },
  { id: 'M03', nome: 'Atrasos não Justificados', categoria: 'Pontualidade', justificado: false },
  { id: 'M04', nome: 'Faltas Justificadas', categoria: 'Falta', justificado: true },
  { id: 'M05', nome: 'Faltas não Justificadas', categoria: 'Falta', justificado: false },
  { id: 'M06', nome: 'Acompanhamento', categoria: 'Saúde', justificado: true },
  { id: 'M07', nome: 'Trânsito', categoria: 'Pontualidade', justificado: true },
  { id: 'M08', nome: 'Odontológico', categoria: 'Saúde', justificado: true },
  { id: 'M09', nome: 'Saída Antecipada', categoria: 'Pontualidade', justificado: true }
];

// Initial empty states for production database
export const INITIAL_ABSENCE_RECORDS: AbsenceRecord[] = [];

// --- CONTROLE DE FÉRIAS ARMAZÉM ---
export const INITIAL_FERIAS_RECORDS: FeriasRecord[] = [];

// --- EX-FUNCIONÁRIOS (HISTÓRICO DE DESLIGAMENTOS) ---
export const INITIAL_EX_FUNCIONARIOS: ExFuncionarioRecord[] = [];



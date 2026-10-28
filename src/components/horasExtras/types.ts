export type HeTab = 'dashboard' | 'registro_he' | 'colaboradores' | 'impressao' | 'sugestoes' | 'logs';

export interface Collaborator {
  id: string;
  name: string;
  role: string; // Cargo/Função
  status?: 'Ativo' | 'Inativo';
  department?: string;
  matricula?: string;
  email?: string;
  dataAdmissao?: string; // YYYY-MM-DD
  tempoEmpresa?: string;
  dataDemissao?: string; // YYYY-MM-DD
  motivoDemissao?: string;
  observacoesDemissao?: string;
  tempoPermanencia?: string;
  rdvAccess?: {
    viajante?: boolean;
    financeiro?: boolean;
  };
  pixType?: 'CPF' | 'CNPJ' | 'E-mail' | 'Telefone' | 'Chave Aleatória' | string;
  pixKey?: string;
}

export interface OvertimeRecord {
  id: string;
  data: string; // YYYY-MM-DD or DD/MM/YYYY
  colaborador: string; // Nome do colaborador validado contra Cadastro
  horaInicio: string; // HH:mm
  horaFim: string; // HH:mm
  totalHeMinutos: number; // Duração em minutos
  totalHeFormatado: string; // "02:30", "08:00", etc.
  assinatura?: string; // Mantido opcional para retrocompatibilidade
  justificativa: string; // Ex: "Recebimento de Café", "Embarque", "Feriado X2"
  validadoRh: boolean; // TRUE / FALSE
  dataValidacao?: string;
  validadoPor?: string;
}

export interface CollaboratorSummary {
  colaborador: string;
  qtdRegistros: number;
  totalMinutos: number;
  totalFormatado: string;
  mediaPorRegistro: string;
  pendingCount?: number;
  validatedCount?: number;
}

export const DOCUMENT_CODE = "F_000";
export const DOCUMENT_REV = "Rev.00 – 04/07/2026";
export const DOCUMENT_TITLE = "CONTROLE E APROVAÇÃO DE HORAS EXTRAS";

/**
 * Validação de permissão estrita: Apenas colaboradores do setor de RH ou administradores
 * possuem permissão para realizar ou revogar a validação de horas extras.
 */
export const isRhUser = (user: any): boolean => {
  if (!user) return false;
  // Administrador master sempre tem acesso completo
  if (user.role === 'admin') return true;

  // Permissão estrita definida na Gestão de Usuários (RBAC):
  // Apenas quem possui a ação 'validate' explicitamente configurada para horas_extras pode validar.
  if (user.permissions && Array.isArray(user.permissions['horas_extras'])) {
    return user.permissions['horas_extras'].includes('validate');
  }

  return false;
};

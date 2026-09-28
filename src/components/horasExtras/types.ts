export type HeTab = 'dashboard' | 'registro_he' | 'colaboradores' | 'impressao';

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

  // 1. Permissões granulares customizadas (RBAC prioritário):
  // Se o colaborador possui configuração de ações para Horas Extras,
  // a permissão de validação depende estritamente da ação 'validate' estar habilitada.
  if (user.permissions && user.permissions['horas_extras']) {
    return user.permissions['horas_extras'].includes('validate');
  }

  // 2. Departamento: Administrativo/RH ou texto contendo RH / Recursos Humanos
  const dept = String(user.departamento || '').toLowerCase();
  if (dept.includes('rh') || dept.includes('recursos humanos') || dept === 'administrativo/rh') {
    return true;
  }

  // 3. Cargo ou função do RH / Gestão de Pessoas / DP
  const cargo = String(user.cargo || user.specialty || '').toLowerCase();
  if (
    cargo.includes('rh') || 
    cargo.includes('recursos humanos') || 
    cargo.includes('departamento pessoal') || 
    cargo.includes('gestão de pessoas') ||
    cargo.includes('gestao de pessoas')
  ) {
    return true;
  }

  // 4. Perfil / Role explícito
  const role = String(user.role || '').toLowerCase();
  if (role === 'rh' || role === 'control') {
    return true;
  }

  // 5. Email corporativo do setor de RH
  const email = String(user.email || '').toLowerCase();
  if (email.startsWith('rh@') || email.includes('recursoshumanos') || email.includes('rh.')) {
    return true;
  }

  return false;
};

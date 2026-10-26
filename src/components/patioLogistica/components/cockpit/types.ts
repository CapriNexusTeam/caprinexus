import { VeiculoPatio, PerfilAcessoChecklist, StatusEtapaPatio, RespostaChecklist } from '../../types';

export type OperationStep =
  | 'IDLE_LOCKED'
  | 'MODAL_ENTRY'
  | 'CHECKLIST_ACTIVE'
  | 'SUBMITTING'
  | 'COMPLETED';

export type TruckEntry = VeiculoPatio;

export interface ChecklistData {
  responsavel: string;
  respostas: Record<string, RespostaChecklist>;
  observacoes?: string;
  bloqueanteReprovado: boolean;
  concluido: boolean;
}

export interface EtapaFluxoInfo {
  id: PerfilAcessoChecklist;
  statusAlvo: StatusEtapaPatio;
  label: string;
  sublabel: string;
  proximaEtapa: StatusEtapaPatio;
  proximaEtapaLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

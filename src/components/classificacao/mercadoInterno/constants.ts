import { MercadoInternoStageDef, MercadoInternoStageId } from './types';

export const MERCADO_INTERNO_STAGES: MercadoInternoStageDef[] = [
  {
    id: 'BUSINESS_CONFIRMED',
    step: 1,
    label: '01 — Confirmação de Negócio / Lançar no Core',
    shortLabel: 'Confirmação no Core',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10 dark:bg-amber-500/20',
    borderColor: 'border-amber-400/40'
  },
  {
    id: 'CONTRACT_WAITING_APPROVAL',
    step: 2,
    label: '02 — Contrato Lançado-Finalizado / Aguardando Aprovação',
    shortLabel: 'Aguardando Aprovação',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10 dark:bg-orange-500/20',
    borderColor: 'border-orange-400/40'
  },
  {
    id: 'CONTRACT_APPROVED',
    step: 3,
    label: '03 — Contrato Aprovado / Emitir Guia de Serviço',
    shortLabel: 'Contrato Aprovado',
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10 dark:bg-blue-500/20',
    borderColor: 'border-blue-400/40'
  },
  {
    id: 'GUIDE_ISSUED',
    step: 4,
    label: '04 — Guia Emitida / Café em Preparo',
    shortLabel: 'Café em Preparo',
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10 dark:bg-indigo-500/20',
    borderColor: 'border-indigo-400/40'
  },
  {
    id: 'COFFEE_PACKED',
    step: 5,
    label: '05 — Café Embalado / Aguardando Pedido',
    shortLabel: 'Café Embalado',
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10 dark:bg-purple-500/20',
    borderColor: 'border-purple-400/40'
  },
  {
    id: 'WAITING_PAYMENT',
    step: 6,
    label: '06 — Pedido de Retirada / Aguardando Pagamento',
    shortLabel: 'Aguardando Pagamento',
    color: 'text-pink-400',
    bgColor: 'bg-pink-500/10 dark:bg-pink-500/20',
    borderColor: 'border-pink-400/40'
  },
  {
    id: 'PAYMENT_CONFIRMED',
    step: 7,
    label: '07 — Pagamento Confirmado / Aguardando Separação',
    shortLabel: 'Pagamento Confirmado',
    color: 'text-teal-400',
    bgColor: 'bg-teal-500/10 dark:bg-teal-500/20',
    borderColor: 'border-teal-400/40'
  },
  {
    id: 'READY_FOR_PICKUP',
    step: 8,
    label: '08 — Pronto para Coleta / Solicitar Coleta',
    shortLabel: 'Pronto para Coleta',
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10 dark:bg-cyan-500/20',
    borderColor: 'border-cyan-400/40'
  },
  {
    id: 'PICKUP_SCHEDULED',
    step: 9,
    label: '09 — Coleta Agendada / Emitir Nota Fiscal',
    shortLabel: 'Coleta Agendada',
    color: 'text-sky-400',
    bgColor: 'bg-sky-500/10 dark:bg-sky-500/20',
    borderColor: 'border-sky-400/40'
  },
  {
    id: 'INVOICE_ISSUED',
    step: 10,
    label: '10 — Nota Fiscal Emitida / Aguardando Embarque',
    shortLabel: 'Nota Fiscal Emitida',
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10 dark:bg-emerald-500/20',
    borderColor: 'border-emerald-400/40'
  },
  {
    id: 'SHIPPED',
    step: 11,
    label: '11 — Embarcado',
    shortLabel: 'Embarcado',
    color: 'text-green-400',
    bgColor: 'bg-green-500/10 dark:bg-green-500/20',
    borderColor: 'border-green-400/40'
  },
  {
    id: 'COMPLETED',
    step: 12,
    label: '12 — Finalizado',
    shortLabel: 'Finalizado',
    color: 'text-slate-400',
    bgColor: 'bg-slate-500/10 dark:bg-slate-500/20',
    borderColor: 'border-slate-400/40'
  }
];

export const STAGE_MAP: Record<MercadoInternoStageId, MercadoInternoStageDef> = MERCADO_INTERNO_STAGES.reduce(
  (acc, stage) => {
    acc[stage.id] = stage;
    return acc;
  },
  {} as Record<MercadoInternoStageId, MercadoInternoStageDef>
);

export const DEFAULT_CHECKLIST_LABELS: string[] = [
  'Contrato emitido',
  'Contrato enviado para o cliente',
  'Contrato aprovado',
  'Contrato assinado',
  'Guia enviada para armazém',
  'Marcação de sacaria aprovada',
  'Marcação de sacaria pronta',
  'Café pronto para ensaque',
  'Café ensacado',
  'Café pronto para embarque',
  'Pagamento confirmado',
  'Coleta agendada',
  'Nota Fiscal emitida',
  'Embarcado',
  'Café entregue'
];

export const STORAGE_KEY_PROCESSO_MI = 'capri_expedicao_mi_processos_v2';
export const FIRESTORE_COLLECTION_PROCESSO_MI = 'expedicao_mi_processos';
export const STORAGE_KEY_PROCESSO_MI_VIEW_MODE = 'capri_expedicao_mi_view_mode_v1';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Plane,
  Sparkles,
  Plus,
  Navigation,
  Printer,
  Download,
  Trash2,
  Edit3,
  Calendar,
  MapPin,
  Building,
  User,
  Users,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Eye,
  FileText,
  DollarSign,
  ShieldCheck,
  ShieldAlert,
  XCircle
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord, RDVStatus, AuditHistoryItem } from '../types/rdv';
import { calculateRDVFinancials, StorageService, ActiveUser } from '../services/storage';
import { getExpenseDisplayValues } from '../services/expenseFormatter';
import { exportExpensesToCSV, downloadRDVReportPDF } from '../services/exportService';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';

interface RDVDetailViewProps {
  rdv: RDVReport;
  expenses: Expense[];
  mileage: MileageRecord[];
  activeUser?: ActiveUser;
  onBack: () => void;
  onOpenScannerForRDV: (rdvId: string) => void;
  onOpenManualExpenseForRDV: (rdvId: string) => void;
  onOpenMileageForRDV: (rdvId: string) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expenseId: string) => void;
  onDeleteMileage: (mileageId: string) => void;
  onUpdateRDV: (updated: RDVReport) => void;
  onOpenPrintView: (rdv: RDVReport) => void;
  onOpenApprovalModal: (rdv: RDVReport) => void;
  onDeleteRDV?: (rdvId: string) => void;
}

export const RDVDetailView: React.FC<RDVDetailViewProps> = ({
  rdv,
  expenses,
  mileage,
  activeUser: propActiveUser,
  onBack,
  onOpenScannerForRDV,
  onOpenManualExpenseForRDV,
  onOpenMileageForRDV,
  onEditExpense,
  onDeleteExpense,
  onDeleteMileage,
  onUpdateRDV,
  onOpenPrintView,
  onOpenApprovalModal,
  onDeleteRDV
}) => {
  const { toast } = useToast();
  const activeUser = propActiveUser || StorageService.getActiveUser();

  const isAuthorized = StorageService.canAccessRDV(activeUser, rdv);
  const isCompleted = StorageService.isRDVCompleted(rdv);
  const canManage = !isCompleted && StorageService.canManageExpenses(activeUser);
  const canDeleteThisRDV = StorageService.canDeleteRDV(activeUser, rdv);

  const [deleteTargetExpense, setDeleteTargetExpense] = useState<string | null>(null);
  const [deleteTargetMileage, setDeleteTargetMileage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isConfirmDeleteRDVOpen, setIsConfirmDeleteRDVOpen] = useState<boolean>(false);

  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-2xl text-center shadow-xl space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Acesso Não Autorizado</h2>
        <p className="text-xs text-slate-500 dark:text-slate-300">
          Você não possui permissão para consultar ou editar o relatório {rdv.code} pertencente a outro viajante ({rdv.employeeName}).
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
        >
          Voltar para Minhas Viagens
        </button>
      </div>
    );
  }

  const [selectedParticipantFilter, setSelectedParticipantFilter] = useState<string>('all');
  const participants = StorageService.getRDVParticipants(rdv);

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = mileage.filter(m => m.rdvId === rdv.id);

  const computed = calculateRDVFinancials(rdv, expenses, mileage);
  const totalSpent = (computed.totalExpenses || 0) + (computed.totalMileage || 0);
  const netBalance = computed.netBalance || 0;

  // Subtotais por participante para consolidação
  const participantSummaries = participants.map(p => {
    const pExpenses = rdvExpenses.filter(e =>
      e.userEmail
        ? e.userEmail.toLowerCase() === p.email.toLowerCase()
        : (p.isCreator || p.email.toLowerCase() === rdv.employeeEmail.toLowerCase())
    );
    const pMileage = rdvMileage.filter(m =>
      m.userEmail
        ? m.userEmail.toLowerCase() === p.email.toLowerCase()
        : (p.isCreator || p.email.toLowerCase() === rdv.employeeEmail.toLowerCase())
    );
    const expTotal = pExpenses.reduce((s, e) => s + (e.totalAmount || 0), 0);
    const kmTotal = pMileage.reduce((s, m) => s + (m.totalAmount || 0), 0);
    return {
      ...p,
      expensesCount: pExpenses.length,
      expensesTotal: expTotal,
      mileageCount: pMileage.length,
      mileageTotal: kmTotal,
      grandTotal: expTotal + kmTotal
    };
  });

  // Filtro de despesas exibidas na listagem
  const displayedExpenses = rdvExpenses.filter(exp => {
    if (selectedParticipantFilter === 'all') return true;
    if (selectedParticipantFilter === 'mine') {
      return exp.userEmail
        ? exp.userEmail.toLowerCase() === activeUser.email.toLowerCase()
        : rdv.employeeEmail.toLowerCase() === activeUser.email.toLowerCase();
    }
    return exp.userEmail
      ? exp.userEmail.toLowerCase() === selectedParticipantFilter.toLowerCase()
      : rdv.employeeEmail.toLowerCase() === selectedParticipantFilter.toLowerCase();
  });

  // Filtro de quilometragem exibida
  const displayedMileage = rdvMileage.filter(m => {
    if (selectedParticipantFilter === 'all') return true;
    if (selectedParticipantFilter === 'mine') {
      return m.userEmail
        ? m.userEmail.toLowerCase() === activeUser.email.toLowerCase()
        : rdv.employeeEmail.toLowerCase() === activeUser.email.toLowerCase();
    }
    return m.userEmail
      ? m.userEmail.toLowerCase() === selectedParticipantFilter.toLowerCase()
      : rdv.employeeEmail.toLowerCase() === selectedParticipantFilter.toLowerCase();
  });

  // Submit RDV for approval
  const handleSubmitForApproval = () => {
    if (rdvExpenses.length === 0 && rdvMileage.length === 0) {
      toast({
        type: 'warning',
        title: 'Relatório vazio',
        description: 'Adicione pelo menos uma despesa ou quilometragem antes de submeter o RDV.'
      });
      return;
    }

    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Submissão para Aprovação',
      previousStatus: rdv.status,
      newStatus: 'Em Análise',
      comment: 'Relatório submetido pelo colaborador para conferência financeira.'
    };

    const updated: RDVReport = {
      ...rdv,
      status: 'Em Análise',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [...rdv.history, historyItem]
    };

    onUpdateRDV(updated);
    toast({
      type: 'success',
      title: 'RDV Submetido!',
      description: 'Seu relatório foi enviado para análise e auditoria da controladoria.'
    });
  };

  // Resubmit RDV after correction
  const handleResubmitForApproval = () => {
    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Reenvio com Correções',
      previousStatus: rdv.status,
      newStatus: 'Em Análise',
      comment: 'Relatório ajustado pelo colaborador e reenviado para reanálise do financeiro.'
    };

    // Remove isFlaggedForCorrection from expenses
    rdvExpenses.forEach(exp => {
      if (exp.isFlaggedForCorrection) {
        onEditExpense({ ...exp, isFlaggedForCorrection: false });
      }
    });

    const updated: RDVReport = {
      ...rdv,
      status: 'Em Análise',
      updatedAt: new Date().toISOString(),
      history: [...rdv.history, historyItem]
    };

    onUpdateRDV(updated);
    toast({
      type: 'success',
      title: 'RDV Reenviado ao Financeiro!',
      description: 'O relatório foi reenviado com sucesso e retornou à fila de conferência.'
    });
  };

  // Mark as Reimbursed / Paid
  const handleMarkAsReimbursed = () => {
    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: 'Liquidação de Reembolso',
      previousStatus: rdv.status,
      newStatus: 'Reembolsado',
      comment: 'Pagamento e conciliação bancária concluídos.'
    };

    const updated: RDVReport = {
      ...rdv,
      status: 'Reembolsado',
      updatedAt: new Date().toISOString(),
      history: [...rdv.history, historyItem]
    };

    onUpdateRDV(updated);
    toast({
      type: 'success',
      title: 'RDV Liquidado!',
      description: 'Prestação de contas finalizada e reembolsada.'
    });
  };

  const statusColors: Record<string, string> = {
    Rascunho: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    'Em Análise': 'bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    'Devolvido para Correção': 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700 font-bold',
    Aprovado: 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    Rejeitado: 'bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-700',
    Reembolsado: 'bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
  };

  return (
    <div className="space-y-5 animate-in fade-in pb-12">
      {/* Top Navigation & Status Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-rose-600 dark:text-rose-400">{rdv.code}</span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    statusColors[rdv.status] || 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {rdv.status}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-0.5">{rdv.title}</h1>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadRDVReportPDF(rdv, expenses, mileage);
                toast({
                  type: 'success',
                  title: 'PDF gerado',
                  description: `Download do relatório ${rdv.code} iniciado.`
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Baixar PDF</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenPrintView(rdv)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Imprimir / PDF</span>
            </button>

            <button
              type="button"
              onClick={() => exportExpensesToCSV(rdv, expenses, mileage)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span>Exportar CSV</span>
            </button>

            {rdv.status === 'Rascunho' && (
              <button
                type="button"
                onClick={handleSubmitForApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
              >
                <Send className="w-4 h-4" />
                <span>Submeter para Aprovação</span>
              </button>
            )}

            {rdv.status === 'Devolvido para Correção' && (
              <button
                type="button"
                onClick={handleResubmitForApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer animate-pulse"
              >
                <Send className="w-4 h-4" />
                <span>Reenviar para o Financeiro</span>
              </button>
            )}

            {(rdv.status === 'Em Análise' || rdv.status === 'Devolvido para Correção') &&
              (StorageService.isFinanceUser(activeUser) || StorageService.isAdminUser(activeUser)) && (
                <button
                  type="button"
                  onClick={() => onOpenApprovalModal(rdv)}
                  className="animate-portaria-pulse inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/30 ring-2 ring-rose-400/60 hover:ring-rose-400 transition-all cursor-pointer select-none active:scale-95 border border-rose-400/40"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-200" />
                  <span>Conferir e Auditar</span>
                </button>
              )}

            {rdv.status === 'Aprovado' && (StorageService.isFinanceUser(activeUser) || StorageService.isAdminUser(activeUser)) && (
              <button
                type="button"
                onClick={handleMarkAsReimbursed}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Marcar como Reembolsado</span>
              </button>
            )}

            {canDeleteThisRDV && (
              <button
                type="button"
                onClick={() => setIsConfirmDeleteRDVOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                title="Excluir ou cancelar esta viagem"
              >
                <Trash2 className="w-4 h-4" />
                <span>Excluir Viagem</span>
              </button>
            )}
          </div>
        </div>

        {/* Card de Prontidão (Pre-flight Checklist) antes do Envio */}
        {(rdv.status === 'Rascunho' || rdv.status === 'Devolvido para Correção') && (() => {
          const totalNotes = rdvExpenses.length;
          const notesWithReceipt = rdvExpenses.filter(e => Boolean(e.receiptImageUrl || e.receiptThumbnail)).length;
          const kmCount = rdvMileage.length;
          const hasAnyItem = totalNotes > 0 || kmCount > 0;
          const allReceiptsAttached = totalNotes > 0 && notesWithReceipt === totalNotes;
          const isReady = hasAnyItem && (totalNotes === 0 || allReceiptsAttached);

          return (
            <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-bold uppercase tracking-wider text-[10px] text-slate-500 dark:text-slate-400">
                  Verificação Pré-Envio:
                </span>

                <span className={`inline-flex items-center gap-1.5 font-semibold ${allReceiptsAttached ? 'text-emerald-700 dark:text-emerald-400' : totalNotes === 0 ? 'text-slate-500 dark:text-slate-400' : 'text-amber-700 dark:text-amber-400'}`}>
                  {allReceiptsAttached ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {totalNotes === 0
                      ? '0 notas lançadas'
                      : `${notesWithReceipt} de ${totalNotes} notas com comprovante anexado`}
                  </span>
                </span>

                <span className="text-slate-300 dark:text-slate-700">·</span>

                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{kmCount > 0 ? `${kmCount} registro(s) de KM` : 'Sem KM lançado'}</span>
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isReady
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : hasAnyItem
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                {isReady ? '✓ Pronto para envio' : hasAnyItem ? 'Comprovantes pendentes' : 'Aguardando lançamentos'}
              </span>
            </div>
          );
        })()}

        {/* Travel Metadata Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <MapPin className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="truncate">Destino: <strong className="text-slate-900 dark:text-white">{rdv.destination}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Calendar className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="truncate">{rdv.departureDate} até {rdv.returnDate}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <User className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="truncate">Colab: <strong className="text-slate-900 dark:text-white">{rdv.employeeName}</strong></span>
          </div>
          {rdv.costCenter && (
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <Building className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
              <span className="truncate">{rdv.costCenter}</span>
            </div>
          )}
        </div>

        {/* Participantes da Viagem */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mr-1">
              <Users className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
              Participantes da Viagem ({participants.length}):
            </span>
            {participants.map(p => {
              const isMe = p.email.toLowerCase() === activeUser.email.toLowerCase();
              return (
                <div
                  key={p.email}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs border ${
                    p.isCreator
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 font-semibold'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <User className="w-3 h-3 opacity-70" />
                  <span>{p.name}</span>
                  {p.isCreator && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-200 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200 font-bold uppercase">
                      Responsável
                    </span>
                  )}
                  {isMe && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-bold">
                      Você
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Return Instructions Banner if status is Devolvido para Correção */}
        {rdv.correctionRequest && rdv.status === 'Devolvido para Correção' && (
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-600/70 text-amber-900 dark:text-amber-200 space-y-3 ring-2 ring-amber-400/40 shadow-sm animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 dark:border-amber-800/60 pb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase tracking-wider block">
                    Prestação de Contas Devolvida para Ajuste
                  </span>
                  <span className="text-[11px] text-amber-700 dark:text-amber-400">
                    Solicitante da auditoria: <strong>{rdv.correctionRequest.requestedBy}</strong>
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 self-start sm:self-center">
                Ação do Viajante Pendente
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-amber-950 dark:text-amber-100">
              <p>
                <strong>Motivo apontado:</strong> <span className="font-semibold underline decoration-amber-400">{rdv.correctionRequest.reason}</span>
                {rdv.correctionRequest.relatedExpenseName && ` — Comprovante: [${rdv.correctionRequest.relatedExpenseName}]`}
              </p>
            </div>

            <div className="p-3 bg-white/80 dark:bg-slate-900/80 rounded-xl border border-amber-200 dark:border-amber-800/70 text-xs text-slate-800 dark:text-slate-200">
              <span className="font-bold text-[11px] text-amber-800 dark:text-amber-300 uppercase block mb-1 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-600" />
                Orientações do Financeiro:
              </span>
              <p className="leading-relaxed pl-5 font-medium">{rdv.correctionRequest.instructions}</p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Ajuste os valores ou substitua as notas fiscais sinalizadas na tabela abaixo e clique em <strong>"Reenviar Agora"</strong>.
              </p>
              <button
                type="button"
                onClick={handleResubmitForApproval}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold text-xs shadow-xs transition-all cursor-pointer shrink-0 active:scale-95"
              >
                <Send className="w-3.5 h-3.5" />
                Reenviar Agora ao Financeiro
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total de Notas Fiscais</span>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
            R$ {(computed.totalExpenses || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">{rdvExpenses.length} comprovantes</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Quilometragem (Km)</span>
          <p className="text-xl font-black text-slate-900 dark:text-white mt-1">
            R$ {(computed.totalMileage || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">{rdvMileage.length} trajetos</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Adiantamento Concedido</span>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
            R$ {(rdv.advanceAmount || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">Depósito prévio</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider block text-slate-500 dark:text-slate-400">
            {netBalance >= 0 ? 'Saldo a Reembolsar' : 'Saldo a Devolver'}
          </span>
          <p
            className={`text-2xl font-black mt-1 ${
              netBalance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            R$ {Math.abs(netBalance).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400">
            {netBalance >= 0 ? 'Empresa reembolsa ao colaborador' : 'Colaborador devolve o excedente'}
          </span>
        </div>
      </div>

      {/* Subtotais por Participante (Visão Consolidada de Auditoria e Prestação de Contas) */}
      {participants.length > 1 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Consolidação de Despesas por Participante
              </h3>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Total Geral da Viagem: <strong className="text-slate-900 dark:text-white font-mono">R$ {totalSpent.toFixed(2)}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {participantSummaries.map(ps => {
              const isMe = ps.email.toLowerCase() === activeUser.email.toLowerCase();
              return (
                <div
                  key={ps.email}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isMe
                      ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50 ring-1 ring-rose-300/40 dark:ring-rose-800/40'
                      : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate">
                      <span className="text-xs font-bold text-slate-900 dark:text-white block truncate">
                        {ps.name}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate block">
                        {ps.email}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ps.isCreator && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-bold uppercase">
                          Resp.
                        </span>
                      )}
                      {isMe && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                          Você
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">
                      {ps.expensesCount} {ps.expensesCount === 1 ? 'comprovante' : 'comprovantes'}
                    </span>
                    <span className="font-mono font-black text-slate-900 dark:text-white">
                      R$ {ps.grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Expenses Table with Scanner Trigger */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Comprovantes e Notas Fiscais ({displayedExpenses.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Despesas individuais vinculadas a este relatório de viagem
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro por Participante quando houver múltiplos viajantes */}
            {participants.length > 1 && (
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold">Exibir:</span>
                <select
                  value={selectedParticipantFilter}
                  onChange={e => setSelectedParticipantFilter(e.target.value)}
                  className="bg-transparent text-slate-800 dark:text-slate-200 text-xs font-semibold focus:outline-none cursor-pointer pr-1"
                >
                  <option value="all" className="bg-white dark:bg-slate-900">Todos os participantes</option>
                  <option value="mine" className="bg-white dark:bg-slate-900">Apenas minhas despesas</option>
                  {participants.map(p => (
                    <option key={p.email} value={p.email} className="bg-white dark:bg-slate-900">
                      {p.name} {p.email.toLowerCase() === activeUser.email.toLowerCase() ? '(Você)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {canManage && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenScannerForRDV(rdv.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-200 animate-pulse" />
                  <span>Escanear Nota</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenManualExpenseForRDV(rdv.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer shadow-xs active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova Despesa</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {displayedExpenses.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <FileText className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Nenhum comprovante encontrado</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {selectedParticipantFilter !== 'all'
                ? 'Nenhum lançamento encontrado para o filtro selecionado.'
                : 'Utilize o scanner inteligente para ler sua nota fiscal ou comprovante de viagem.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Feed Cards (< lg) */}
            <div className="lg:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {displayedExpenses.map(exp => {
                const canEditThis = StorageService.canEditExpense(activeUser, exp, rdv);
                const display = getExpenseDisplayValues(exp);
                const statusLabel = exp.verificationStatus || (exp.isFlaggedForCorrection ? 'Requer Correção' : 'Pendente');
                const statusClass =
                  exp.verificationStatus === 'Conferido'
                    ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : exp.verificationStatus === 'Com divergência' || exp.verificationStatus === 'Documento ausente' || exp.isFlaggedForCorrection
                    ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700';

                return (
                  <div key={exp.id} className="p-3.5 flex items-center gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                    {/* Miniatura 44x44px à esquerda */}
                    {exp.receiptThumbnail ? (
                      <button
                        type="button"
                        onClick={() => setPreviewImage(exp.receiptThumbnail || null)}
                        className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 cursor-pointer"
                      >
                        <img src={exp.receiptThumbnail} alt="Nota" className="w-full h-full object-cover" />
                      </button>
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}

                    {/* Centro: Estabelecimento + Categoria/Data + Tag de Status */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {exp.establishment}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {exp.category} · <span className="font-mono">{exp.date}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                    </div>

                    {/* Direita: Valor Mono em destaque + Ações */}
                    <div className="text-right shrink-0 space-y-1">
                      <div className="text-sm font-black font-mono text-slate-900 dark:text-white">
                        {display.primary}
                      </div>
                      {display.secondary && (
                        <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                          {display.secondary}
                        </div>
                      )}
                      {canEditThis && (
                        <div className="flex items-center justify-end gap-1 pt-0.5">
                          <button
                            type="button"
                            onClick={() => onEditExpense(exp)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Editar despesa"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargetExpense(exp.id)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            title="Excluir despesa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= lg) */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs min-w-full">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="p-3 pl-4">Documento</th>
                  <th className="p-3">Data</th>
                  <th className="p-3">Participante</th>
                  <th className="p-3">Categoria</th>
                  <th className="p-3">Estabelecimento / CNPJ</th>
                  <th className="p-3">Doc Fiscal</th>
                  <th className="p-3">Confiança OCR</th>
                  <th className="p-3 text-right">Valor (R$)</th>
                  <th className="p-3 text-right pr-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {displayedExpenses.map(exp => {
                  const canEditThis = StorageService.canEditExpense(activeUser, exp, rdv);
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="p-3 pl-4">
                        {exp.receiptThumbnail ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(exp.receiptThumbnail || null)}
                            className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:ring-2 hover:ring-rose-500 transition-all cursor-pointer flex items-center justify-center shadow-2xs"
                          >
                            <img
                              src={exp.receiptThumbnail}
                              alt="Nota Fiscal"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-400">
                            <FileText className="w-5 h-5" />
                          </div>
                        )}
                      </td>

                      <td className="p-3 font-mono font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {exp.date}
                      </td>

                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 shrink-0">
                            <User className="w-3 h-3" />
                          </div>
                          <div className="truncate max-w-[130px]">
                            <span className="font-semibold text-slate-900 dark:text-white block text-xs truncate">
                              {exp.userName || exp.userEmail || rdv.employeeName}
                            </span>
                            {exp.userEmail?.toLowerCase() === activeUser.email.toLowerCase() ? (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold block">
                                Você
                              </span>
                            ) : exp.userEmail ? (
                              <span className="text-[10px] text-slate-400 block font-mono truncate">
                                {exp.userEmail}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium">
                          {exp.category}
                        </span>
                      </td>

                      <td className="p-3">
                        <div className="font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                          {exp.establishment}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {exp.cnpj || (exp.receiptNumber ? `Nº ${exp.receiptNumber}` : 'Sem CNPJ')}
                        </div>
                        {exp.manuallyEditedByFinance && (
                          <div
                            className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded font-semibold mt-1"
                            title={exp.financeEditNote ? `Ajustado pelo Financeiro (${exp.financeEditedBy || 'Auditor'}): ${exp.financeEditNote}` : 'Ajustado pelo Financeiro'}
                          >
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Ajustado pelo Financeiro</span>
                          </div>
                        )}
                        {exp.isFlaggedForCorrection && (
                          <div className="inline-flex items-center gap-1 text-[10px] bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded font-bold mt-1">
                            <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                            <span>Requer Correção</span>
                          </div>
                        )}
                        {exp.verificationStatus && (
                          <div
                            className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-bold mt-1 border ${
                              exp.verificationStatus === 'Conferido'
                                ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : exp.verificationStatus === 'Com divergência'
                                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                : exp.verificationStatus === 'Documento ausente'
                                ? 'bg-red-50 dark:bg-red-950/70 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                                : exp.verificationStatus === 'Documento ilegível'
                                ? 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                : 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            }`}
                            title={exp.verificationNote ? `Auditoria: ${exp.verificationNote}` : `Status da Auditoria: ${exp.verificationStatus}`}
                          >
                            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                            <span>Auditoria: {exp.verificationStatus}</span>
                            {exp.verificationNote && <span className="opacity-80 font-normal">({exp.verificationNote})</span>}
                          </div>
                        )}
                        {exp.policyViolations && exp.policyViolations.length > 0 && (
                          <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>Excedeu teto de política</span>
                          </div>
                        )}
                      </td>

                      <td className="p-3">
                        {exp.isFiscalDocument ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> NFC-e / NF-e
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            Recibo Comum
                          </span>
                        )}
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              (exp.confidence?.overall || 0.9) >= 0.9
                                ? 'bg-emerald-500'
                                : 'bg-amber-500'
                            }`}
                          />
                          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            {Math.round((exp.confidence?.overall || 0.9) * 100)}%
                          </span>
                        </div>
                      </td>

                      <td className="p-3 text-right font-black text-slate-900 dark:text-white text-sm">
                        {(() => {
                          const display = getExpenseDisplayValues(exp);
                          return (
                            <div>
                              <div>{display.primary}</div>
                              {display.secondary && (
                                <div className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                  {display.secondary}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>

                      <td className="p-3 text-right pr-4">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEditThis}
                            onClick={() => canEditThis && onEditExpense(exp)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              canEditThis
                                ? 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
                                : 'text-slate-300 dark:text-slate-600 opacity-30 cursor-not-allowed'
                            }`}
                            title={canEditThis ? 'Editar despesa' : 'Apenas o autor da nota fiscal ou o Financeiro podem alterar este registro'}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEditThis}
                            onClick={() => canEditThis && setDeleteTargetExpense(exp.id)}
                            className={`p-1.5 rounded-lg transition-colors ${
                              canEditThis
                                ? 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer'
                                : 'text-slate-300 dark:text-slate-600 opacity-30 cursor-not-allowed'
                            }`}
                            title={canEditThis ? 'Excluir despesa' : 'Apenas o autor da nota fiscal ou o Financeiro podem excluir este registro'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* Mileage Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Quilometragem Rodada (Km) ({displayedMileage.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Deslocamentos com veículo próprio</p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => onOpenMileageForRDV(rdv.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 text-xs font-bold cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Lançar Km</span>
            </button>
          )}
        </div>

        {displayedMileage.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-xs">
            {selectedParticipantFilter !== 'all'
              ? 'Nenhum deslocamento por quilometragem para o participante filtrado.'
              : 'Nenhum deslocamento por quilometragem registrado nesta viagem.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="p-3 pl-4">Data</th>
                  <th className="p-3">Condutor</th>
                  <th className="p-3">Origem ➔ Destino</th>
                  <th className="p-3">Motivo</th>
                  <th className="p-3 text-center">Distância</th>
                  <th className="p-3 text-right">Tarifa/Km</th>
                  <th className="p-3 text-right">Total (R$)</th>
                  <th className="p-3 text-right pr-4">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {displayedMileage.map(m => {
                  const canDeleteMileage =
                    StorageService.canManageExpenses(activeUser) ||
                    (m.userEmail
                      ? m.userEmail.toLowerCase() === activeUser.email.toLowerCase()
                      : rdv.employeeEmail.toLowerCase() === activeUser.email.toLowerCase());

                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3 pl-4 font-mono font-medium text-slate-600 dark:text-slate-300">{m.date}</td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3 h-3 text-slate-400" />
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {m.userName || m.userEmail || rdv.employeeName}
                          </span>
                          {m.userEmail?.toLowerCase() === activeUser.email.toLowerCase() && (
                            <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                              Você
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-900 dark:text-white">
                        {m.origin} ➔ {m.destination}
                      </td>
                      <td className="p-3 text-slate-500 dark:text-slate-400">{m.purpose}</td>
                      <td className="p-3 text-center font-bold text-rose-600 dark:text-rose-400">{m.distanceKm} km</td>
                      <td className="p-3 text-right text-slate-600 dark:text-slate-300">R$ {m.ratePerKm.toFixed(2)}</td>
                      <td className="p-3 text-right font-black text-slate-900 dark:text-white">
                        R$ {m.totalAmount.toFixed(2)}
                      </td>
                      <td className="p-3 text-right pr-4">
                        <button
                          type="button"
                          disabled={!canDeleteMileage}
                          onClick={() => canDeleteMileage && setDeleteTargetMileage(m.id)}
                          className={`p-1 rounded transition-colors ${
                            canDeleteMileage
                              ? 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer'
                              : 'text-slate-300 dark:text-slate-600 opacity-30 cursor-not-allowed'
                          }`}
                          title={canDeleteMileage ? 'Excluir quilometragem' : 'Apenas quem lançou ou o Financeiro podem excluir este trajeto'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
        )}
      </div>

      {/* Audit History Timeline */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-5 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Histórico de Auditoria e Rastreabilidade Completa
            </h3>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            {rdv.history.length} {rdv.history.length === 1 ? 'evento registrado' : 'eventos registrados'}
          </span>
        </div>

        <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
          {rdv.history.map((hist, idx) => {
            const isApproved = hist.action.toLowerCase().includes('aprov') || hist.action.toLowerCase().includes('reembols');
            const isReturned = hist.action.toLowerCase().includes('devolv') || hist.action.toLowerCase().includes('corre');
            const isRejected = hist.action.toLowerCase().includes('rejeit');
            const isResubmit = hist.action.toLowerCase().includes('reenv') || hist.action.toLowerCase().includes('submet');
            const isEdit = hist.action.toLowerCase().includes('edição') || hist.action.toLowerCase().includes('ajuste');

            const badgeBg = isApproved
              ? 'bg-emerald-500 text-white'
              : isReturned
              ? 'bg-amber-500 text-white'
              : isRejected
              ? 'bg-rose-500 text-white'
              : isEdit
              ? 'bg-purple-500 text-white'
              : isResubmit
              ? 'bg-blue-500 text-white'
              : 'bg-slate-500 text-white';

            return (
              <div key={hist.id || idx} className="relative flex flex-col gap-1 text-xs">
                {/* Node marker */}
                <div className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full ${badgeBg} flex items-center justify-center ring-4 ring-white dark:ring-slate-900 shadow-xs`}>
                  {isApproved ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : isReturned ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : isRejected ? (
                    <XCircle className="w-3 h-3" />
                  ) : isEdit ? (
                    <Edit3 className="w-2.5 h-2.5" />
                  ) : (
                    <Send className="w-2.5 h-2.5" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                    isApproved
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : isReturned
                      ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                      : isRejected
                      ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      : isEdit
                      ? 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}>
                    {hist.action}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {new Date(hist.date).toLocaleString('pt-BR')}
                  </span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 mt-1">
                  <p className="text-slate-700 dark:text-slate-300 text-xs">
                    Responsável: <strong className="text-slate-900 dark:text-white">{hist.user}</strong>{' '}
                    <span className="text-slate-500 dark:text-slate-400">({hist.role})</span>
                  </p>
                  {hist.comment && (
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-1 pl-2 border-l-2 border-rose-500/40 italic">
                      "{hist.comment}"
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Delete RDV Modal */}
      {isConfirmDeleteRDVOpen && (
        <ConfirmModal
          isOpen={true}
          title={`Excluir Viagem ${rdv.code}?`}
          message={(() => {
            const hasLinks = rdvExpenses.length > 0 || rdvMileage.length > 0 || (rdv.history && rdv.history.length > 1);
            return (
              <div className="space-y-3 text-left">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div><strong>Viagem:</strong> {rdv.title} ({rdv.code})</div>
                  <div><strong>Destino:</strong> {rdv.destination}</div>
                  <div><strong>Viajante:</strong> {rdv.employeeName}</div>
                  <div><strong>Período:</strong> {rdv.departureDate.split('-').reverse().join('/')} a {rdv.returnDate.split('-').reverse().join('/')}</div>
                  <div><strong>Situação:</strong> {rdv.status}</div>
                </div>

                {hasLinks ? (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                    Atenção: Esta viagem possui <strong>{rdvExpenses.length} comprovante(s)/despesa(s)</strong> vinculados. O cancelamento seguro será realizado para preservar o histórico documental e fiscal.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Esta viagem está em rascunho sem despesas vinculadas e será removida do sistema.
                  </p>
                )}
              </div>
            );
          })()}
          confirmLabel="Sim, Confirmar Exclusão"
          isDestructive={true}
          onConfirm={() => {
            if (onDeleteRDV) {
              onDeleteRDV(rdv.id);
            } else {
              const res = StorageService.deleteRDV(rdv.id, activeUser);
              toast({
                type: res.success ? 'success' : 'error',
                title: res.success ? 'Viagem excluída' : 'Erro ao excluir',
                description: res.message
              });
              onBack();
            }
            setIsConfirmDeleteRDVOpen(false);
          }}
          onCancel={() => setIsConfirmDeleteRDVOpen(false)}
        />
      )}

      {/* Delete Expense Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetExpense)}
        title="Excluir Comprovante?"
        message="Tem certeza que deseja remover esta despesa do relatório?"
        confirmLabel="Sim, Excluir"
        isDestructive={true}
        onConfirm={() => {
          if (deleteTargetExpense) {
            onDeleteExpense(deleteTargetExpense);
            setDeleteTargetExpense(null);
            toast({ type: 'success', title: 'Despesa excluída com sucesso!' });
          }
        }}
        onCancel={() => setDeleteTargetExpense(null)}
      />

      {/* Delete Mileage Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetMileage)}
        title="Excluir Quilometragem?"
        message="Tem certeza que deseja remover este deslocamento de Km?"
        confirmLabel="Sim, Excluir"
        isDestructive={true}
        onConfirm={() => {
          if (deleteTargetMileage) {
            onDeleteMileage(deleteTargetMileage);
            setDeleteTargetMileage(null);
            toast({ type: 'success', title: 'Quilometragem excluída!' });
          }
        }}
        onCancel={() => setDeleteTargetMileage(null)}
      />

      {/* Image Preview Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs cursor-pointer"
        >
          <div className="relative max-w-lg max-h-[85vh] p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl">
            <img
              src={previewImage}
              alt="Comprovante"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
            <p className="text-center text-xs font-semibold text-slate-500 dark:text-slate-400 mt-2">
              Clique em qualquer lugar para fechar
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

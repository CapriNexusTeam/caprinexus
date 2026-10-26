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
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
  Eye,
  FileText,
  DollarSign,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { RDVReport, Expense, MileageRecord, RDVStatus, AuditHistoryItem } from '../types/rdv';
import { calculateRDVFinancials, StorageService, ActiveUser } from '../services/storage';
import { exportExpensesToCSV } from '../services/exportService';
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
  onOpenApprovalModal
}) => {
  const { toast } = useToast();
  const activeUser = propActiveUser || StorageService.getActiveUser();

  const isAuthorized = StorageService.canAccessRDV(activeUser, rdv);
  const canManage = StorageService.canManageExpenses(activeUser);

  const [deleteTargetExpense, setDeleteTargetExpense] = useState<string | null>(null);
  const [deleteTargetMileage, setDeleteTargetMileage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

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

  const rdvExpenses = expenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = mileage.filter(m => m.rdvId === rdv.id);

  const computed = calculateRDVFinancials(rdv, expenses, mileage);
  const totalSpent = (computed.totalExpenses || 0) + (computed.totalMileage || 0);
  const netBalance = computed.netBalance || 0;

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
          </div>
        </div>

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

        {/* Return Instructions Banner if status is Devolvido para Correção */}
        {rdv.correctionRequest && rdv.status === 'Devolvido para Correção' && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Relatório Devolvido pelo Financeiro para Correção
              </span>
              <span className="text-[11px] text-amber-700 dark:text-amber-400">
                Solicitado por {rdv.correctionRequest.requestedBy}
              </span>
            </div>
            <p className="text-xs text-amber-900 dark:text-amber-200">
              <strong>Motivo apontado:</strong> {rdv.correctionRequest.reason}
              {rdv.correctionRequest.relatedExpenseName && ` — [${rdv.correctionRequest.relatedExpenseName}]`}
            </p>
            <div className="p-3 bg-white/70 dark:bg-amber-900/30 rounded-lg border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-100">
              <span className="font-bold text-[11px] text-amber-800 dark:text-amber-300 uppercase block mb-0.5">
                Orientações do Financeiro:
              </span>
              <p className="leading-relaxed">{rdv.correctionRequest.instructions}</p>
            </div>
            <div className="flex items-center justify-between pt-1">
              <p className="text-[11px] text-amber-800 dark:text-amber-300 italic">
                Edite as informações ou substitua as notas fiscais sinalizadas na tabela abaixo e clique em <strong>"Reenviar para o Financeiro"</strong>.
              </p>
              <button
                type="button"
                onClick={handleResubmitForApproval}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold text-xs shadow-xs transition-all cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Reenviar Agora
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

      {/* Expenses Table with Scanner Trigger */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Comprovantes e Notas Fiscais ({rdvExpenses.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Despesas vinculadas a este relatório de viagem
            </p>
          </div>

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

        {rdvExpenses.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <FileText className="w-10 h-10 text-slate-400 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Nenhum comprovante lançado ainda</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Utilize o scanner inteligente para ler sua nota fiscal ou comprovante de viagem.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 sm:mx-0">
            <table className="w-full text-left text-xs min-w-[640px] sm:min-w-full">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="p-3 pl-4">Documento</th>
                  <th className="p-3">Data</th>
                  <th className="p-3">Categoria</th>
                  <th className="p-3">Estabelecimento / CNPJ</th>
                  <th className="p-3">Doc Fiscal</th>
                  <th className="p-3">Confiança OCR</th>
                  <th className="p-3 text-right">Valor (R$)</th>
                  <th className="p-3 text-right pr-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {rdvExpenses.map(exp => (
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
                      R$ {exp.totalAmount.toFixed(2)}
                    </td>

                    <td className="p-3 text-right pr-4">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Editar despesa"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetExpense(exp.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          title="Excluir despesa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mileage Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Quilometragem Rodada (Km) ({rdvMileage.length})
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

        {rdvMileage.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-xs">
            Nenhum deslocamento por quilometragem registrado nesta viagem.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 dark:border-slate-800">
                <tr>
                  <th className="p-3 pl-4">Data</th>
                  <th className="p-3">Origem ➔ Destino</th>
                  <th className="p-3">Motivo</th>
                  <th className="p-3 text-center">Distância</th>
                  <th className="p-3 text-right">Tarifa/Km</th>
                  <th className="p-3 text-right">Total (R$)</th>
                  <th className="p-3 text-right pr-4">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {rdvMileage.map(m => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 pl-4 font-mono font-medium text-slate-600 dark:text-slate-300">{m.date}</td>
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
                        onClick={() => setDeleteTargetMileage(m.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit History Timeline */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Histórico de Auditoria e Aprovação
        </h3>
        <div className="space-y-3">
          {rdv.history.map((hist, idx) => (
            <div key={hist.id || idx} className="flex items-start gap-3 text-xs">
              <div className="w-2 h-2 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">{hist.action}</span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(hist.date).toLocaleString('pt-BR')}
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Por <strong>{hist.user}</strong> ({hist.role})
                  {hist.comment && ` — "${hist.comment}"`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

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

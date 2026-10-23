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
      <div className="max-w-md mx-auto my-16 p-8 bg-[#1f0a17] border border-rose-900/60 rounded-2xl text-center shadow-2xl space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-950/80 border border-rose-800 text-rose-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white">Acesso Não Autorizado</h2>
        <p className="text-xs text-slate-300">
          Você não possui permissão para consultar ou editar o relatório {rdv.code} pertencente a outro viajante ({rdv.employeeName}).
        </p>
        <button
          onClick={onBack}
          className="mt-2 px-5 py-2.5 rounded-xl bg-[#821a36] hover:bg-[#961e3f] text-white text-xs font-bold transition-all shadow-md cursor-pointer"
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
      comment: 'RDV enviado para conferência da gerência e auditoria.'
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
      title: 'RDV submetido!',
      description: 'O relatório foi enviado para análise do setor financeiro.'
    });
  };

  // Reenviar para o Financeiro após correções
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
    Rascunho: 'bg-slate-100 text-slate-700 border-slate-200',
    'Em Análise': 'bg-amber-50 text-amber-800 border-amber-200',
    'Devolvido para Correção': 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
    Aprovado: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Rejeitado: 'bg-rose-50 text-rose-800 border-rose-200',
    Reembolsado: 'bg-blue-50 text-blue-800 border-blue-200'
  };

  return (
    <div className="space-y-6 animate-in fade-in pb-12">
      {/* Top Navigation & Status Bar */}
      <div className="bg-[#200a16] rounded-2xl p-4 sm:p-6 border border-[#381123] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-[#2c0f20] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold text-[#f4728f]">{rdv.code}</span>
                <span
                  className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                    statusColors[rdv.status] || 'bg-[#2b0f1e] text-slate-300'
                  }`}
                >
                  {rdv.status}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-white mt-0.5">{rdv.title}</h1>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onOpenPrintView(rdv)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#f4728f]" />
              Imprimir / PDF
            </button>

            <button
              onClick={() => exportExpensesToCSV(rdv, expenses, mileage)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#f4728f]" />
              Exportar CSV
            </button>

            {rdv.status === 'Rascunho' && (
              <button
                onClick={handleSubmitForApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Submeter para Aprovação
              </button>
            )}

            {rdv.status === 'Devolvido para Correção' && (
              <button
                onClick={handleResubmitForApproval}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer animate-pulse"
              >
                <Send className="w-4 h-4" />
                Reenviar para o Financeiro
              </button>
            )}

            {(rdv.status === 'Em Análise' || rdv.status === 'Devolvido para Correção') &&
              activeUser.role !== 'Colaborador' && (
                <button
                  onClick={() => onOpenApprovalModal(rdv)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#fca5a5]" />
                  Conferência Lado a Lado (Financeiro)
                </button>
              )}

            {rdv.status === 'Aprovado' && activeUser.role !== 'Colaborador' && (
              <button
                onClick={handleMarkAsReimbursed}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0e2e21] hover:bg-[#133d2c] border border-emerald-800 text-emerald-300 text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Marcar como Reembolsado
              </button>
            )}
          </div>

        </div>

        {/* Travel Metadata Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#361023] text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <MapPin className="w-4 h-4 text-[#f4728f] shrink-0" />
            <span className="truncate">Destino: <strong className="text-white">{rdv.destination}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Calendar className="w-4 h-4 text-[#f4728f] shrink-0" />
            <span className="truncate">{rdv.departureDate} até {rdv.returnDate}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <User className="w-4 h-4 text-[#f4728f] shrink-0" />
            <span className="truncate">Colab: <strong className="text-white">{rdv.employeeName}</strong></span>
          </div>
          {rdv.costCenter && (
            <div className="flex items-center gap-2 text-slate-300">
              <Building className="w-4 h-4 text-[#f4728f] shrink-0" />
              <span className="truncate">{rdv.costCenter}</span>
            </div>
          )}
        </div>

        {/* Return Instructions Banner if status is Devolvido para Correção */}
        {rdv.correctionRequest && rdv.status === 'Devolvido para Correção' && (
          <div className="p-4 rounded-xl bg-[#3b2112] border border-[#b45309]/60 text-amber-200 space-y-2 animate-in fade-in">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Relatório Devolvido pelo Financeiro para Correção
              </span>
              <span className="text-[11px] text-amber-400">
                Solicitado por {rdv.correctionRequest.requestedBy}
              </span>
            </div>
            <p className="text-xs text-amber-200">
              <strong>Motivo apontado:</strong> {rdv.correctionRequest.reason}
              {rdv.correctionRequest.relatedExpenseName && ` — [${rdv.correctionRequest.relatedExpenseName}]`}
            </p>
            <div className="p-3 bg-[#24130b] rounded-lg border border-[#78350f]/60 text-xs text-amber-100">
              <span className="font-bold text-[11px] text-amber-400 uppercase block mb-0.5">
                Orientações do Financeiro:
              </span>
              <p className="leading-relaxed">{rdv.correctionRequest.instructions}</p>
            </div>
            <div className="flex items-center justify-between pt-1">
              <p className="text-[11px] text-amber-300 italic">
                Edite as informações ou substitua as notas fiscais sinalizadas na tabela abaixo e clique em <strong>"Reenviar para o Financeiro"</strong>.
              </p>
              <button
                onClick={handleResubmitForApproval}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold text-xs shadow transition-all cursor-pointer shrink-0"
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
        <div className="bg-[#200a16] rounded-2xl p-4 border border-[#381123] shadow-xs">
          <span className="text-xs text-slate-400 font-semibold">Total de Notas Fiscais</span>
          <p className="text-xl font-black text-white mt-1">
            R$ {(computed.totalExpenses || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-500">{rdvExpenses.length} comprovantes</span>
        </div>

        <div className="bg-[#200a16] rounded-2xl p-4 border border-[#381123] shadow-xs">
          <span className="text-xs text-slate-400 font-semibold">Quilometragem (Km)</span>
          <p className="text-xl font-black text-white mt-1">
            R$ {(computed.totalMileage || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-500">{rdvMileage.length} trajetos</span>
        </div>

        <div className="bg-[#200a16] rounded-2xl p-4 border border-[#381123] shadow-xs">
          <span className="text-xs text-slate-400 font-semibold">Adiantamento Concedido</span>
          <p className="text-xl font-black text-white mt-1">
            R$ {(rdv.advanceAmount || 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-500">Depósito prévio</span>
        </div>

        <div className="bg-[#200a16] rounded-2xl p-4 border border-[#381123] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider block text-slate-400">
            {netBalance >= 0 ? 'Saldo a Reembolsar' : 'Saldo a Devolver'}
          </span>
          <p
            className={`text-2xl font-black mt-1 ${
              netBalance >= 0 ? 'text-emerald-400' : 'text-amber-400'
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
      <div className="bg-[#200a16] rounded-2xl border border-[#381123] shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#361023] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Comprovantes & Notas Fiscais ({rdvExpenses.length})
            </h2>
            <p className="text-xs text-slate-400">
              Despesas vinculadas a este relatório de viagem
            </p>
          </div>

          {canManage && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenScannerForRDV(rdv.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#fca5a5]" />
                Escanear Nota (OCR)
              </button>
              <button
                onClick={() => onOpenManualExpenseForRDV(rdv.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Lançamento Manual
              </button>
            </div>
          )}
        </div>

        {rdvExpenses.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <FileText className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-200">Nenhum comprovante lançado ainda</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Utilize o scanner inteligente para ler sua nota fiscal ou comprovante de viagem.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 sm:mx-0">
            <table className="w-full text-left text-xs min-w-[640px] sm:min-w-full">
              <thead className="bg-[#180812] text-slate-300 font-semibold border-b border-[#361023]">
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
              <tbody className="divide-y divide-[#361023]">
                {rdvExpenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-[#280c1d] transition-colors">
                    <td className="p-3 pl-4">
                      {exp.receiptThumbnail ? (
                        <button
                          onClick={() => setPreviewImage(exp.receiptThumbnail || null)}
                          className="w-10 h-10 rounded-lg overflow-hidden border border-[#44152e] bg-[#180812] hover:ring-2 hover:ring-[#821a36] transition-all cursor-pointer flex items-center justify-center"
                        >
                          <img
                            src={exp.receiptThumbnail}
                            alt="Nota Fiscal"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#280c1d] border border-[#44152e] flex items-center justify-center text-slate-500">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                    </td>

                    <td className="p-3 font-mono font-medium text-slate-300 whitespace-nowrap">
                      {exp.date}
                    </td>

                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-md bg-[#2b0f1e] text-slate-200 border border-[#48152e] font-medium">
                        {exp.category}
                      </span>
                    </td>

                    <td className="p-3">
                      <div className="font-bold text-white truncate max-w-[200px]">
                        {exp.establishment}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {exp.cnpj || (exp.receiptNumber ? `Nº ${exp.receiptNumber}` : 'Sem CNPJ')}
                      </div>
                      {exp.manuallyEditedByFinance && (
                        <div
                          className="inline-flex items-center gap-1 text-[10px] bg-[#0e2e21] text-emerald-300 border border-emerald-800 px-1.5 py-0.5 rounded font-semibold mt-1"
                          title={exp.financeEditNote ? `Ajustado pelo Financeiro (${exp.financeEditedBy || 'Auditor'}): ${exp.financeEditNote}` : 'Ajustado pelo Financeiro'}
                        >
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                          <span>Ajustado pelo Financeiro</span>
                        </div>
                      )}
                      {exp.isFlaggedForCorrection && (
                        <div className="inline-flex items-center gap-1 text-[10px] bg-[#3b2112] text-amber-300 border border-[#b45309]/60 px-1.5 py-0.5 rounded font-bold mt-1">
                          <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
                          <span>Requer Correção</span>
                        </div>
                      )}
                      {exp.verificationStatus && (
                        <div
                          className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-bold mt-1 border ${
                            exp.verificationStatus === 'Conferido'
                              ? 'bg-emerald-950/70 text-emerald-300 border-emerald-800'
                              : exp.verificationStatus === 'Com divergência'
                              ? 'bg-rose-950/70 text-rose-300 border-rose-800'
                              : exp.verificationStatus === 'Documento ausente'
                              ? 'bg-red-950/70 text-red-300 border-red-800'
                              : exp.verificationStatus === 'Documento ilegível'
                              ? 'bg-purple-950/70 text-purple-300 border-purple-800'
                              : 'bg-amber-950/70 text-amber-300 border-amber-800'
                          }`}
                          title={exp.verificationNote ? `Auditoria: ${exp.verificationNote}` : `Status da Auditoria: ${exp.verificationStatus}`}
                        >
                          <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                          <span>Auditoria: {exp.verificationStatus}</span>
                          {exp.verificationNote && <span className="opacity-80 font-normal">({exp.verificationNote})</span>}
                        </div>
                      )}
                      {exp.policyViolations && exp.policyViolations.length > 0 && (
                        <div className="text-[10px] text-rose-400 font-semibold flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>Excedeu teto de política</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3">
                      {exp.isFiscalDocument ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-[#0e2e21] text-emerald-300 border border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> NFC-e / NF-e
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 bg-[#2b0f1e] px-2 py-0.5 rounded border border-[#48152e]">
                          Recibo Comum
                        </span>
                      )}
                    </td>

                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            (exp.confidence?.overall || 0.9) >= 0.9
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-slate-300">
                          {Math.round((exp.confidence?.overall || 0.9) * 100)}%
                        </span>
                      </div>
                    </td>

                    <td className="p-3 text-right font-black text-white text-sm">
                      R$ {exp.totalAmount.toFixed(2)}
                    </td>

                    <td className="p-3 text-right pr-4">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => onEditExpense(exp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#f4728f] hover:bg-[#2c0f20] transition-colors cursor-pointer"
                          title="Editar despesa"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetExpense(exp.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-[#3d111c] transition-colors cursor-pointer"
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
      <div className="bg-[#200a16] rounded-2xl border border-[#381123] shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#361023] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Quilometragem Rodada (Km) ({rdvMileage.length})
            </h2>
            <p className="text-xs text-slate-400">Deslocamentos com veículo próprio</p>
          </div>
          {canManage && (
            <button
              onClick={() => onOpenMileageForRDV(rdv.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#280c1d] hover:bg-[#341126] border border-[#44152e] text-[#f4728f] text-xs font-bold cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              Lançar Km
            </button>
          )}
        </div>

        {rdvMileage.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs">
            Nenhum deslocamento por quilometragem registrado nesta viagem.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#180812] text-slate-300 font-semibold border-b border-[#361023]">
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
              <tbody className="divide-y divide-[#361023]">
                {rdvMileage.map(m => (
                  <tr key={m.id} className="hover:bg-[#280c1d]">
                    <td className="p-3 pl-4 font-mono font-medium text-slate-300">{m.date}</td>
                    <td className="p-3 font-semibold text-white">
                      {m.origin} ➔ {m.destination}
                    </td>
                    <td className="p-3 text-slate-400">{m.purpose}</td>
                    <td className="p-3 text-center font-bold text-[#f4728f]">{m.distanceKm} km</td>
                    <td className="p-3 text-right text-slate-300">R$ {m.ratePerKm.toFixed(2)}</td>
                    <td className="p-3 text-right font-black text-white">
                      R$ {m.totalAmount.toFixed(2)}
                    </td>
                    <td className="p-3 text-right pr-4">
                      <button
                        onClick={() => setDeleteTargetMileage(m.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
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
      <div className="bg-[#200a16] rounded-2xl p-5 border border-[#381123] shadow-xs">
        <h3 className="text-sm font-bold text-white mb-4">
          Histórico de Auditoria & Aprovação
        </h3>
        <div className="space-y-3">
          {rdv.history.map((hist, idx) => (
            <div key={hist.id || idx} className="flex items-start gap-3 text-xs">
              <div className="w-2 h-2 rounded-full bg-[#f4728f] mt-1.5 shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{hist.action}</span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(hist.date).toLocaleString('pt-BR')}
                  </span>
                </div>
                <p className="text-slate-300 mt-0.5">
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xs cursor-pointer"
        >
          <div className="relative max-w-lg max-h-[85vh] p-3 bg-[#200a16] border border-[#381123] rounded-2xl shadow-2xl">
            <img
              src={previewImage}
              alt="Comprovante"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
            <p className="text-center text-xs font-semibold text-slate-400 mt-2">
              Clique em qualquer lugar para fechar
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

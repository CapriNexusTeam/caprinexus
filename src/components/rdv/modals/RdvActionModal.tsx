// src/components/rdv/modals/RdvActionModal.tsx
// Modal Consolidado de Detalhes, Ações e Histórico Imutável acionado pelo Botão de Exclamação Amarelo

import React, { useState } from 'react';
import { 
  X, 
  AlertCircle, 
  CheckCircle2, 
  Clock, 
  RotateCcw, 
  Edit3, 
  Trash2, 
  Calendar, 
  User, 
  Car, 
  MapPin, 
  Navigation, 
  FileText, 
  CreditCard, 
  History, 
  Lock, 
  ShieldCheck, 
  Eye,
  AlertTriangle
} from 'lucide-react';
import { 
  RdvRecord, 
  RdvPaymentStatus, 
  RDV_PAYMENT_STATUS_LABELS,
  RdvAuditLogEntry
} from '../types/rdv';
import { formatLocalDateBr, verifyRdvDeletionPassword } from '../services/rdvService';

interface RdvActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: RdvRecord | null;
  currentUser: any;
  canValidatePayment: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onOpenEdit: (record: RdvRecord) => void;
  onTogglePayment: (record: RdvRecord, newStatus: RdvPaymentStatus, justification?: string) => Promise<void>;
  onDelete: (record: RdvRecord, password: string) => Promise<void>;
}

export const RdvActionModal: React.FC<RdvActionModalProps> = ({
  isOpen,
  onClose,
  record,
  currentUser,
  canValidatePayment,
  canEdit,
  canDelete,
  onOpenEdit,
  onTogglePayment,
  onDelete
}) => {
  if (!isOpen || !record) return null;

  const [activeTab, setActiveTab] = useState<'detalhes' | 'historico'>('detalhes');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Estados de confirmação para alteração de status financeiro
  const [paymentConfirmModal, setPaymentConfirmModal] = useState<{
    open: boolean;
    targetStatus: RdvPaymentStatus;
    justification: string;
  }>({ open: false, targetStatus: 'PAID', justification: '' });

  // Estados de exclusão protegida por senha
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const isPaid = record.paymentStatus === 'PAID';

  const handleStartPaymentToggle = (targetStatus: RdvPaymentStatus) => {
    setPaymentConfirmModal({
      open: true,
      targetStatus,
      justification: ''
    });
  };

  const handleConfirmPaymentToggle = async () => {
    setIsProcessing(true);
    setErrorMessage('');
    try {
      await onTogglePayment(record, paymentConfirmModal.targetStatus, paymentConfirmModal.justification);
      setPaymentConfirmModal({ open: false, targetStatus: 'PAID', justification: '' });
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Falha ao alterar status financeiro.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteError('');
    if (!verifyRdvDeletionPassword(deletePassword)) {
      setDeleteError('Senha de autorização incorreta!');
      return;
    }

    setIsProcessing(true);
    try {
      await onDelete(record, deletePassword);
      setDeleteModalOpen(false);
      setDeletePassword('');
      onClose();
    } catch (err: any) {
      setDeleteError(err?.message || 'Erro ao excluir registro.');
    } finally {
      setIsProcessing(false);
    }
  };

  const auditHistory: RdvAuditLogEntry[] = Array.isArray(record.auditTrail) ? record.auditTrail : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full my-6 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabeçalho */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-black text-slate-900 dark:text-white">
                  {record.numRdv}
                </span>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  isPaid
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}>
                  {isPaid ? <CheckCircle2 size={12} /> : <Clock size={12} />}
                  <span>{RDV_PAYMENT_STATUS_LABELS[record.paymentStatus]}</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {record.collaboratorName} • {formatLocalDateBr(record.date)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Abas Superiores */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-6 pt-2 bg-slate-50/50 dark:bg-slate-900 shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('detalhes')}
            className={`pb-2.5 px-3 text-xs font-bold flex items-center gap-1.5 transition border-b-2 cursor-pointer ${
              activeTab === 'detalhes'
                ? 'border-amber-500 text-amber-500'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Eye size={14} />
            <span>Detalhes da Viagem</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('historico')}
            className={`pb-2.5 px-3 text-xs font-bold flex items-center gap-1.5 transition border-b-2 cursor-pointer ${
              activeTab === 'historico'
                ? 'border-amber-500 text-amber-500'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History size={14} />
            <span>Histórico de Alterações</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              {auditHistory.length}
            </span>
          </button>
        </div>

        {/* Conteúdo das Abas */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === 'detalhes' && (
            <div className="space-y-4 text-xs">
              {/* Card de Indicadores Principais */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Data</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono text-sm">
                    {formatLocalDateBr(record.date)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Quilometragem</span>
                  <span className="font-bold text-teal-600 dark:text-teal-400 font-mono text-sm">
                    {record.distanceKm} km
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Veículo</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1 mt-0.5">
                    <Car size={13} className="text-teal-500" />
                    <span>{record.vehicleType || record.vehicle}</span>
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60">
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-semibold">Status</span>
                  <span className={`font-bold inline-block mt-0.5 ${isPaid ? 'text-emerald-500' : 'text-amber-500'}`}>
                    {RDV_PAYMENT_STATUS_LABELS[record.paymentStatus]}
                  </span>
                </div>
              </div>

              {/* Dados do Colaborador e Destino */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-start gap-2.5">
                  <User size={16} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Colaborador</span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{record.collaboratorName}</span>
                    {record.collaboratorRole && (
                      <span className="text-slate-500 dark:text-slate-400 text-xs block">{record.collaboratorRole}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <MapPin size={16} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Destino / Percurso</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{record.destination}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                  <FileText size={16} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Motivo da Viagem</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{record.reason}</span>
                    {record.reasonDetails && (
                      <p className="text-[11px] text-slate-500 mt-0.5">{record.reasonDetails}</p>
                    )}
                  </div>
                </div>

                {record.pixKey && (
                  <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <CreditCard size={16} className="text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Chave PIX</span>
                      <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">{record.pixKey}</span>
                      {record.pixType && (
                        <span className="text-[10px] text-slate-500 ml-2">({record.pixType})</span>
                      )}
                    </div>
                  </div>
                )}

                {record.notes && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Observações</span>
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                      {record.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Informações de Auditoria e Fechamento */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                <div>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Registrado por: </span>
                  <span>{record.createdBy} em {formatLocalDateBr(record.createdAt)}</span>
                </div>
                {record.paidAt && (
                  <div className="text-emerald-600 dark:text-emerald-400 font-medium">
                    <span>Validado como Pago por: </span>
                    <span className="font-bold">{record.paidBy || 'Validador'}</span> em {formatLocalDateBr(record.paidAt)}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'historico' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <ShieldCheck size={16} className="shrink-0 text-amber-500" />
                <span>Trilha de auditoria imutável: registra toda alteração de campos, justificativa e validação de pagamento.</span>
              </div>

              {auditHistory.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Nenhum evento registrado no histórico deste RDV.
                </div>
              ) : (
                <div className="space-y-3">
                  {auditHistory.map((item, idx) => (
                    <div 
                      key={item.id || idx}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                          item.action === 'CRIAÇÃO' 
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30' 
                            : item.action === 'VALIDAÇÃO'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : item.action === 'ESTORNO'
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                            : 'bg-purple-500/15 text-purple-400 border border-purple-500/30'
                        }`}>
                          {item.action}
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {new Date(item.changedAt).toLocaleString('pt-BR')}
                        </span>
                      </div>

                      <div className="text-slate-700 dark:text-slate-300">
                        <span className="font-bold text-slate-900 dark:text-white">{item.changedBy}: </span>
                        <span>{item.details || item.reason}</span>
                      </div>

                      {item.fieldName && (
                        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-slate-400 block text-[9px] font-bold uppercase">Antes:</span>
                            <span className="line-through text-rose-500 dark:text-rose-400">{item.oldValue || '—'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[9px] font-bold uppercase">Depois:</span>
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{item.newValue || '—'}</span>
                          </div>
                        </div>
                      )}

                      {item.reason && item.action === 'EDIÇÃO' && (
                        <div className="text-[11px] italic text-slate-500 dark:text-slate-400">
                          Justificativa: "{item.reason}"
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Barra de Ações (Rodapé) */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2">
            {/* Ação 1: Validar Pagamento (Exclusivo para validador) */}
            {canValidatePayment && (
              isPaid ? (
                <button
                  type="button"
                  onClick={() => handleStartPaymentToggle('PENDING_PAYMENT')}
                  disabled={isProcessing}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400 border border-amber-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  title="Retornar o status financeiro para Pendente"
                >
                  <RotateCcw size={14} />
                  <span>Retornar para Pendente</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartPaymentToggle('PAID')}
                  disabled={isProcessing}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition flex items-center gap-1.5 cursor-pointer"
                  title="Marcar o RDV como Pago"
                >
                  <CheckCircle2 size={14} />
                  <span>Marcar como Pago</span>
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Ação 2: Editar Registro */}
            {canEdit && (!isPaid || canValidatePayment) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEdit(record);
                }}
                disabled={isProcessing}
                className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="Editar dados da viagem"
              >
                <Edit3 size={14} />
                <span>Editar</span>
              </button>
            )}

            {/* Ação 3: Excluir Registro (Protegido por senha) */}
            {canDelete && (
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                disabled={isProcessing}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                title="Excluir este RDV com senha"
              >
                <Trash2 size={14} />
                <span>Excluir</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>

        {/* Sub-modal: Confirmação de Alteração de Status Financeiro */}
        {paymentConfirmModal.open && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-xl border ${
                  paymentConfirmModal.targetStatus === 'PAID'
                    ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-500 border-amber-500/30'
                }`}>
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {paymentConfirmModal.targetStatus === 'PAID'
                      ? 'Confirmar Validação de Pagamento'
                      : 'Retornar para Pendente de Pagamento'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {record.numRdv} • {record.collaboratorName}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300">
                {paymentConfirmModal.targetStatus === 'PAID'
                  ? 'Esta ação marcará a despesa como quitada e registrará seu usuário na auditoria financeira.'
                  : 'Esta ação retornará o relatório para o fluxo de pendência para validação.'}
              </p>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">
                  Justificativa / Parecer (Opcional):
                </label>
                <input
                  type="text"
                  value={paymentConfirmModal.justification}
                  onChange={(e) => setPaymentConfirmModal(prev => ({ ...prev, justification: e.target.value }))}
                  placeholder="Ex: Pagamento conferido via comprovante PIX..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentConfirmModal({ open: false, targetStatus: 'PAID', justification: '' })}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPaymentToggle}
                  disabled={isProcessing}
                  className={`px-4 py-2 rounded-xl text-xs font-black shadow-md transition flex items-center gap-1.5 cursor-pointer ${
                    paymentConfirmModal.targetStatus === 'PAID'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                      : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                  }`}
                >
                  <CheckCircle2 size={14} />
                  <span>{isProcessing ? 'Validando...' : 'Confirmar'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sub-modal: Exclusão Segura com Senha de Autorização */}
        {deleteModalOpen && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleUp">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30">
                  <AlertTriangle size={22} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Excluir Relatório de Viagem
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {record.numRdv} • {record.collaboratorName}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300">
                Esta ação é irreversível e removerá o registro do sistema. Digite a senha de segurança do sistema para autorizar.
              </p>

              {deleteError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs">
                  {deleteError}
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block flex items-center gap-1">
                  <Lock size={12} />
                  <span>Senha de Autorização:</span>
                </label>
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Digite a senha autorizada..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setDeletePassword('');
                    setDeleteError('');
                  }}
                  disabled={isProcessing}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 text-xs font-bold transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isProcessing || !deletePassword}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span>{isProcessing ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};


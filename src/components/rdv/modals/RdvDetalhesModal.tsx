import React, { useState } from 'react';
import { 
  X, 
  Car, 
  Calendar, 
  User, 
  MapPin, 
  Gauge, 
  FileText, 
  CreditCard, 
  CheckCircle2, 
  Clock, 
  Copy, 
  Check, 
  AlertTriangle, 
  Edit2, 
  Trash2, 
  ArrowLeftRight,
  ShieldAlert
} from 'lucide-react';
import { RdvRecord, RDV_PAYMENT_STATUS_LABELS } from '../types/rdv';
import { formatLocalDateBr } from '../services/rdvService';

interface RdvDetalhesModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: RdvRecord | null;
  onEdit?: (record: RdvRecord) => void;
  onDelete?: (record: RdvRecord) => void;
  onMarkAsPaid?: (record: RdvRecord) => Promise<void> | void;
  onReturnToPending?: (record: RdvRecord, reason: string) => Promise<void> | void;
  isAuthorizedAdmin: boolean;
  currentUserName: string;
}

export const RdvDetalhesModal: React.FC<RdvDetalhesModalProps> = ({
  isOpen,
  onClose,
  record,
  onEdit,
  onDelete,
  onMarkAsPaid,
  onReturnToPending,
  isAuthorizedAdmin,
  currentUserName
}) => {
  const [copiedPix, setCopiedPix] = useState(false);
  const [confirmingPay, setConfirmingPay] = useState(false);
  const [confirmingReturn, setConfirmingReturn] = useState(false);
  const [returnReason, setReturnReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen || !record) return null;

  const isPaid = record.paymentStatus === 'PAID';

  const handleCopyPix = () => {
    if (record.pixKey) {
      navigator.clipboard.writeText(record.pixKey);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
    }
  };

  const handleConfirmPayment = async () => {
    if (!onMarkAsPaid) return;
    try {
      setIsProcessing(true);
      await onMarkAsPaid(record);
      setConfirmingPay(false);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmReturn = async () => {
    if (!onReturnToPending) return;
    try {
      setIsProcessing(true);
      await onReturnToPending(record, returnReason.trim());
      setConfirmingReturn(false);
      setReturnReason('');
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-detalhes-title"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
              <Car size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="modal-detalhes-title" className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  {record.numRdv}
                </h3>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    isPaid
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                  }`}
                >
                  {isPaid ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                  {RDV_PAYMENT_STATUS_LABELS[record.paymentStatus]}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Viagem realizada em {formatLocalDateBr(record.date)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Fechar detalhes"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 text-sm text-slate-700 dark:text-slate-300">
          
          {/* Confirmação de Pagamento Inline */}
          {confirmingPay && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3 animate-fadeIn">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Confirmar Pagamento do RDV
                  </h4>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                    Deseja marcar o registro <strong>{record.numRdv}</strong> ({record.collaboratorName}) como <strong>Pago</strong>? Esta ação será registrada no histórico de auditoria por {currentUserName}.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmingPay(false)}
                  disabled={isProcessing}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPayment}
                  disabled={isProcessing}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  {isProcessing ? 'Gravando...' : 'Confirmar Pagamento'}
                </button>
              </div>
            </div>
          )}

          {/* Confirmação de Retorno para Pendente Inline */}
          {confirmingReturn && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-3 animate-fadeIn">
              <div className="flex items-start gap-3">
                <AlertTriangle size={20} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h4 className="font-semibold text-amber-900 dark:text-amber-200">
                    Retornar Status para Pendente
                  </h4>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                    O registro <strong>{record.numRdv}</strong> voltará para &quot;Pendente para pagamento&quot;. Informe o motivo para auditoria:
                  </p>
                  <input
                    type="text"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Motivo do retorno (ex.: ajuste de comprovante, cancelamento bancário)..."
                    className="w-full mt-2 px-3 py-1.5 text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmingReturn(false)}
                  disabled={isProcessing}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReturn}
                  disabled={isProcessing}
                  className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5"
                >
                  {isProcessing ? 'Gravando...' : 'Confirmar Retorno'}
                </button>
              </div>
            </div>
          )}

          {/* Grid de Informações Principais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Colaborador */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <User size={14} className="text-teal-500" />
                <span>Colaborador</span>
              </div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {record.collaboratorName}
              </p>
              {(record.collaboratorRole || record.collaboratorDepartment) && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {[record.collaboratorRole, record.collaboratorDepartment].filter(Boolean).join(' • ')}
                </p>
              )}
            </div>

            {/* Veículo */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Car size={14} className="text-teal-500" />
                <span>Veículo</span>
              </div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {record.vehicle}
              </p>
            </div>

            {/* Destino */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <MapPin size={14} className="text-teal-500" />
                <span>Destino / Endereço</span>
              </div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {record.destination}
              </p>
            </div>

            {/* Quilometragem */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <Gauge size={14} className="text-teal-500" />
                <span>Quilometragem Total</span>
              </div>
              <p className="font-bold text-lg text-teal-600 dark:text-teal-400">
                {record.distanceKm.toLocaleString('pt-BR')} km
              </p>
            </div>

            {/* Motivo */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1 sm:col-span-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <FileText size={14} className="text-teal-500" />
                <span>Motivo da Viagem</span>
              </div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {record.reason}
              </p>
              {record.reasonDetails && (
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {record.reasonDetails}
                </p>
              )}
            </div>

            {/* Observações */}
            {record.notes && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800/80 space-y-1 sm:col-span-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Observações Adicionais
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line">
                  {record.notes}
                </p>
              </div>
            )}

            {/* Chave PIX */}
            <div className="p-3.5 rounded-xl bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-800/50 space-y-2 sm:col-span-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300">
                  <CreditCard size={15} />
                  <span>Chave PIX para Pagamento</span>
                </div>
                {record.pixType && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 font-medium">
                    {record.pixType}
                  </span>
                )}
              </div>
              {record.pixKey ? (
                <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-teal-100 dark:border-teal-900/60">
                  <span className="font-mono text-sm text-slate-800 dark:text-slate-200 select-all">
                    {record.pixKey}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    className="p-1.5 rounded-md text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 transition-colors flex items-center gap-1 text-xs font-medium"
                    title="Copiar Chave PIX"
                  >
                    {copiedPix ? (
                      <>
                        <Check size={14} className="text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">
                  Nenhuma chave PIX cadastrada para este colaborador no momento do lançamento.
                </p>
              )}
            </div>

          </div>

          {/* Trilha de Auditoria e Metadados */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5 text-slate-500 dark:text-slate-400">
            <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <Clock size={13} />
              <span>Registro e Auditoria</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-slate-400">Lançado por:</span>{' '}
                <span className="font-medium text-slate-600 dark:text-slate-300">{record.createdBy || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400">Lançado em:</span>{' '}
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {record.createdAt ? new Date(record.createdAt).toLocaleString('pt-BR') : '-'}
                </span>
              </div>

              {isPaid && (
                <>
                  <div>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Pago por:</span>{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{record.paidBy || '-'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Pago em:</span>{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {record.paidAt ? new Date(record.paidAt).toLocaleString('pt-BR') : '-'}
                    </span>
                  </div>
                </>
              )}

              {record.returnToPendingAt && (
                <div className="sm:col-span-2 text-amber-600 dark:text-amber-400">
                  <span>Último estorno para pendente:</span>{' '}
                  <span className="font-medium">
                    {new Date(record.returnToPendingAt).toLocaleString('pt-BR')} por {record.returnToPendingBy || '-'}
                  </span>
                  {record.returnToPendingReason && (
                    <span className="block italic text-slate-500 dark:text-slate-400 mt-0.5">
                      Motivo: &quot;{record.returnToPendingReason}&quot;
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onEdit && (!isPaid || isAuthorizedAdmin) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(record);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5"
              >
                <Edit2 size={14} />
                <span>Editar</span>
              </button>
            )}

            {onDelete && isAuthorizedAdmin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(record);
                }}
                className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1.5"
              >
                <Trash2 size={14} />
                <span>Excluir</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Ações Administrativas de Status Financeiro */}
            {isAuthorizedAdmin && !isPaid && onMarkAsPaid && !confirmingPay && (
              <button
                type="button"
                onClick={() => setConfirmingPay(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5"
              >
                <CheckCircle2 size={15} />
                <span>Marcar como Pago</span>
              </button>
            )}

            {isAuthorizedAdmin && isPaid && onReturnToPending && !confirmingReturn && (
              <button
                type="button"
                onClick={() => setConfirmingReturn(true)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-md shadow-amber-600/20 transition-all flex items-center gap-1.5"
              >
                <ArrowLeftRight size={15} />
                <span>Retornar para Pendente</span>
              </button>
            )}

            {!isAuthorizedAdmin && (
              <span className="text-xs text-slate-400 flex items-center gap-1">
                <ShieldAlert size={13} />
                Alteração de pagamento restrita à administração
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


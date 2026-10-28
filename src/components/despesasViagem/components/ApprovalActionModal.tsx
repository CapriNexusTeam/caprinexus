import React, { useState } from 'react';
import { X, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { RDVReport, RDVStatus, AuditHistoryItem } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from './Toast';

interface ApprovalActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  rdv: RDVReport;
  onUpdateRDV: (updated: RDVReport) => void;
}

export const ApprovalActionModal: React.FC<ApprovalActionModalProps> = ({
  isOpen,
  onClose,
  rdv,
  onUpdateRDV
}) => {
  const { toast } = useToast();
  const activeUser = StorageService.getActiveUser();

  const [decision, setDecision] = useState<'Aprovado' | 'Rejeitado' | 'Rascunho'>('Aprovado');
  const [comment, setComment] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (decision === 'Rejeitado' && !comment.trim()) {
      toast({
        type: 'warning',
        title: 'Justificativa obrigatória',
        description: 'Ao reprovar um RDV, informe o motivo para que o colaborador possa corrigir.'
      });
      return;
    }

    const actionText =
      decision === 'Aprovado'
        ? 'Aprovação de Despesas'
        : decision === 'Rejeitado'
        ? 'Reprovação de Relatório'
        : 'Solicitação de Ajuste';

    const historyItem: AuditHistoryItem = {
      id: `hist-${Date.now()}`,
      date: new Date().toISOString(),
      user: activeUser.name,
      role: activeUser.role,
      action: actionText,
      comment: comment.trim() || undefined,
      previousStatus: rdv.status,
      newStatus: decision as RDVStatus
    };

    const updated: RDVReport = {
      ...rdv,
      status: decision as RDVStatus,
      updatedAt: new Date().toISOString(),
      approvedAt: decision === 'Aprovado' ? new Date().toISOString() : rdv.approvedAt,
      approvedBy: decision === 'Aprovado' ? `${activeUser.name} (${activeUser.role})` : rdv.approvedBy,
      history: [...rdv.history, historyItem]
    };

    onUpdateRDV(updated);
    toast({
      type: decision === 'Aprovado' ? 'success' : 'warning',
      title: `RDV ${decision}!`,
      description: `O relatório ${rdv.code} foi marcado como ${decision}.`
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in zoom-in-95">
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-850/80 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Avaliação e Parecer do Gestor</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {rdv.code} — {rdv.employeeName}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-white dark:bg-slate-900">
          <div className="p-3 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">Destino:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{rdv.destination}</span>
            </div>
            {rdv.costCenter && (
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Centro de Custo:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{rdv.costCenter}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Decisão de Auditoria *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDecision('Aprovado')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Aprovado'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300'
                }`}
              >
                <CheckCircle className="w-5 h-5 text-emerald-500" />
                Aprovar RDV
              </button>

              <button
                type="button"
                onClick={() => setDecision('Rascunho')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Rascunho'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300'
                }`}
              >
                <AlertCircle className="w-5 h-5 text-amber-500" />
                Pedir Ajuste
              </button>

              <button
                type="button"
                onClick={() => setDecision('Rejeitado')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Rejeitado'
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300'
                }`}
              >
                <XCircle className="w-5 h-5 text-rose-500" />
                Reprovar
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Comentário / Parecer de Aprovação
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder={
                decision === 'Aprovado'
                  ? 'Ex: Todas as notas conferidas de acordo com as políticas corporativas.'
                  : 'Descreva a pendência ou o motivo da glosa...'
              }
              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-xl text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95 ${
                decision === 'Aprovado'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : decision === 'Rejeitado'
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-amber-600 hover:bg-amber-500'
              }`}
            >
              Confirmar Decisão
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

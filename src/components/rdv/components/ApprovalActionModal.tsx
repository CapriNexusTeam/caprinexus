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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-xs">
      <div className="bg-[#180812] rounded-2xl w-full max-w-lg shadow-2xl border border-[#381123] overflow-hidden animate-in zoom-in-95">
        <div className="px-6 py-4 bg-[#14080e] border-b border-[#381123] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Avaliação & Parecer do Gestor</h2>
            <p className="text-xs text-slate-400">
              {rdv.code} — {rdv.employeeName}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-[#180812]">
          <div className="p-3 bg-[#200a16] rounded-xl border border-[#381123] text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Destino:</span>
              <span className="font-semibold text-slate-200">{rdv.destination}</span>
            </div>
            {rdv.costCenter && (
              <div className="flex justify-between">
                <span className="text-slate-400">Centro de Custo:</span>
                <span className="font-semibold text-slate-200">{rdv.costCenter}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Decisão de Auditoria *
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDecision('Aprovado')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Aprovado'
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/30'
                    : 'border-[#381123] bg-[#200a16] hover:bg-[#280c1d] text-slate-300'
                }`}
              >
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                Aprovar RDV
              </button>

              <button
                type="button"
                onClick={() => setDecision('Rascunho')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Rascunho'
                    ? 'bg-amber-950/60 border-amber-500 text-amber-300 ring-2 ring-amber-500/30'
                    : 'border-[#381123] bg-[#200a16] hover:bg-[#280c1d] text-slate-300'
                }`}
              >
                <AlertCircle className="w-5 h-5 text-amber-400" />
                Pedir Ajuste
              </button>

              <button
                type="button"
                onClick={() => setDecision('Rejeitado')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  decision === 'Rejeitado'
                    ? 'bg-rose-950/60 border-rose-500 text-rose-300 ring-2 ring-rose-500/30'
                    : 'border-[#381123] bg-[#200a16] hover:bg-[#280c1d] text-slate-300'
                }`}
              >
                <XCircle className="w-5 h-5 text-rose-400" />
                Reprovar
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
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
              className="w-full text-xs px-3 py-2 rounded-xl border border-[#381123] bg-[#280c1d] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#a32247]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#381123]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-300 bg-[#280c1d] hover:bg-[#341026] border border-[#381123] rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-xl text-white text-xs font-bold shadow-md transition-all cursor-pointer ${
                decision === 'Aprovado'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'
                  : decision === 'Rejeitado'
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30'
                  : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30'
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

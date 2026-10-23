import React, { useMemo } from 'react';
import { OvertimeRecord, Collaborator, isRhUser } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { 
  X, 
  Calendar, 
  Clock, 
  User, 
  FileText, 
  ShieldCheck, 
  AlertCircle, 
  RotateCcw, 
  Edit3, 
  Trash2, 
  CheckCheck
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../common';

interface HeDetalhesModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: OvertimeRecord | null;
  onEdit: (record: OvertimeRecord) => void;
  onValidate: (id: string) => void;
  onUnvalidate: (id: string) => void;
  onDelete: (id: string) => void;
  canEdit: boolean;
  canDelete: boolean;
  canValidateRh: boolean;
}

export const HeDetalhesModal: React.FC<HeDetalhesModalProps> = ({
  isOpen,
  onClose,
  record,
  onEdit,
  onValidate,
  onUnvalidate,
  onDelete,
  canEdit,
  canDelete,
  canValidateRh,
}) => {
  const { user } = useAuth();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = React.useState(false);

  if (!isOpen || !record) return null;

  const dataFormatada = record.data.includes('-')
    ? record.data.split('-').reverse().join('/')
    : record.data;

  const dataValFormatada = record.dataValidacao
    ? (record.dataValidacao.includes('-') ? record.dataValidacao.split('-').reverse().join('/') : record.dataValidacao)
    : null;

  const handleConfirmValidate = () => {
    onValidate(record.id);
    onClose();
  };

  const handleConfirmUnvalidate = () => {
    onUnvalidate(record.id);
    onClose();
  };

  const handleConfirmDelete = () => {
    onDelete(record.id);
    setIsDeleteModalOpen(false);
    onClose();
  };

  const handleTriggerEdit = () => {
    onClose();
    onEdit(record);
  };

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-7 my-auto animate-scale-up text-slate-900 dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl shadow-sm ${
              record.validadoRh
                ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                : 'bg-amber-500 text-white shadow-amber-500/20'
            }`}>
              {record.validadoRh ? <ShieldCheck size={22} className="stroke-[2.5]" /> : <AlertCircle size={22} className="stroke-[2.5]" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                  Detalhes da Hora Extra
                </h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  record.validadoRh
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                    : 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-500/20'
                }`}>
                  {record.validadoRh ? 'Homologado RH' : 'Pendente de Validação'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Central de visualização e ações operacionais do apontamento
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar detalhes"
          >
            <X size={18} />
          </button>
        </div>

        {/* Informações Estruturadas do Apontamento */}
        <div className="mt-5 space-y-4 text-xs">
          
          {/* Card Principal: Colaborador e Data */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1.5">
                <User size={12} className="text-indigo-500" />
                <span>Colaborador</span>
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate" title={record.colaborador}>
                {record.colaborador}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1 flex items-center gap-1.5">
                <Calendar size={12} className="text-indigo-500" />
                <span>Data do Apontamento</span>
              </span>
              <p className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100">
                {dataFormatada}
              </p>
            </div>
          </div>

          {/* Card Horários e Duração */}
          <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60 grid grid-cols-3 gap-3 text-center">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Início
              </span>
              <span className="text-sm font-mono font-black text-slate-900 dark:text-slate-100">
                {record.horaInicio}
              </span>
            </div>

            <div className="border-x border-indigo-200/60 dark:border-indigo-800/60">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
                Término
              </span>
              <span className="text-sm font-mono font-black text-slate-900 dark:text-slate-100">
                {record.horaFim}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block mb-1">
                Duração Total
              </span>
              <span className="text-base font-mono font-black text-indigo-700 dark:text-indigo-300">
                {record.totalHeFormatado}
              </span>
            </div>
          </div>

          {/* Motivo / Justificativa */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block flex items-center gap-1.5">
              <FileText size={12} className="text-indigo-500" />
              <span>Motivo / Justificativa Operacional</span>
            </span>
            <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
              {record.justificativa || 'Nenhum motivo informado.'}
            </p>
          </div>

          {/* Status e Auditoria de Validação do RH */}
          <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex items-center justify-between text-xs">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-400">Homologação RH:</span>
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                {record.validadoRh 
                  ? `Validado por ${record.validadoPor || 'RH'} ${dataValFormatada ? `em ${dataValFormatada}` : ''}`
                  : 'Aguardando validação e conferência do RH'}
              </p>
            </div>
            <div className="shrink-0">
              {record.validadoRh ? (
                <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-bold text-[11px] inline-flex items-center gap-1">
                  <CheckCheck size={13} />
                  <span>Validado</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-white font-bold text-[11px] inline-flex items-center gap-1">
                  <AlertCircle size={13} />
                  <span>Pendente</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Rodapé: Ações Disponíveis */}
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          {/* Excluir (Lado Esquerdo) */}
          {canDelete && (
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="px-3.5 py-2 text-rose-600 hover:text-white hover:bg-rose-600 active:bg-rose-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-rose-200 dark:border-rose-900/50"
              title="Excluir este lançamento"
            >
              <Trash2 size={14} />
              <span>Excluir</span>
            </button>
          )}

          {/* Ações Centrais / Direita */}
          <div className="flex items-center gap-2 ml-auto flex-wrap">
            {/* Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl font-bold cursor-pointer transition-colors text-xs"
            >
              Fechar
            </button>

            {/* Editar */}
            {canEdit && (
              <button
                type="button"
                onClick={handleTriggerEdit}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                title="Editar este apontamento"
              >
                <Edit3 size={14} />
                <span>Editar</span>
              </button>
            )}

            {/* Ações de Validação RH (Conforme Status) */}
            {canValidateRh && (
              record.validadoRh ? (
                <button
                  type="button"
                  onClick={handleConfirmUnvalidate}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  title="Retornar para pendente de validação"
                >
                  <RotateCcw size={14} />
                  <span>Retornar para Pendente</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmValidate}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  title="Homologar e validar hora extra pelo RH"
                >
                  <ShieldCheck size={14} />
                  <span>Validar Hora Extra</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {isDeleteModalOpen && (
        <ConfirmDeleteModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleConfirmDelete}
          title="Excluir Lançamento de Hora Extra"
          itemDescription={`Apontamento: ${record.colaborador} em ${dataFormatada} (${record.totalHeFormatado || '00:00'})`}
          impactWarning="Esta ação removerá o registro de hora extra permanentemente da base de dados."
        />
      )}
    </div>
  );
};

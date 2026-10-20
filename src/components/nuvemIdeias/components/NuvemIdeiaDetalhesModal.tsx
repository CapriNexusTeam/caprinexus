import React, { useState } from 'react';
import { 
  X, 
  Lightbulb, 
  Calendar, 
  User, 
  Building2, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Edit3, 
  Trash2, 
  ShieldCheck,
  Check,
  RotateCcw,
  ArrowRight,
  ExternalLink
} from 'lucide-react';
import { NuvemIdeiaItem } from '../../../types';
import { STATUS_CONFIG, normalizarStatusIdeia } from '../types';

interface NuvemIdeiaDetalhesModalProps {
  isOpen: boolean;
  onClose: () => void;
  ideia: NuvemIdeiaItem | null;
  onUpdateStatus: (id: string, newStatus: string, observacoes?: string, responsavel?: string) => Promise<void> | void;
  onDeleteIdeia: (id: string) => Promise<void> | void;
  canManage: boolean;
  currentUserName: string;
}

export const NuvemIdeiaDetalhesModal: React.FC<NuvemIdeiaDetalhesModalProps> = ({
  isOpen,
  onClose,
  ideia,
  onUpdateStatus,
  onDeleteIdeia,
  canManage,
  currentUserName
}) => {
  if (!isOpen || !ideia) return null;

  const currentStatus = normalizarStatusIdeia(ideia.status);
  const cfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.NOVA;

  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState(currentStatus);
  const [observacoes, setObservacoes] = useState(ideia.acaoTomada || '');
  const [responsavel, setResponsavel] = useState(ideia.responsavelAcao || currentUserName);
  const [isSaving, setIsSaving] = useState(false);

  const dataFormatada = ideia.data.includes('-')
    ? ideia.data.split('-').reverse().join('/')
    : ideia.data;

  const handleSalvarStatus = async () => {
    setIsSaving(true);
    try {
      await onUpdateStatus(ideia.id, selectedStatus, observacoes, responsavel);
      setIsEditingStatus(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (window.confirm(`Tem certeza que deseja excluir esta ideia proposta por ${ideia.colaborador}?`)) {
      await onDeleteIdeia(ideia.id);
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-7 my-auto max-h-[92vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700 animate-scale-up text-slate-900 dark:text-white"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-md shadow-amber-500/25">
              <Lightbulb size={24} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                  Detalhes da Ideia
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
                  {cfg.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registrada em {dataFormatada} • {ideia.setor}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Fechar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Informações Principais */}
        <div className="mt-5 space-y-4 text-xs">
          
          {/* Metadados: Autor, Data, Setor, Benefício */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Autor</span>
              <span className="font-bold text-slate-800 dark:text-slate-100 truncate block" title={ideia.colaborador}>
                {ideia.colaborador}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Data de Registro</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-100 block">
                {dataFormatada}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Setor</span>
              <span className="font-bold text-amber-600 dark:text-amber-400 truncate block" title={ideia.setor}>
                {ideia.setor}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[10px] font-black uppercase text-slate-400 block mb-0.5">Benefício</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400 truncate block" title={ideia.beneficioEsperado}>
                {ideia.beneficioEsperado}
              </span>
            </div>
          </div>

          {/* Problema / Oportunidade Observada */}
          <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/40 space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
              Problema / Oportunidade Percebida
            </span>
            <p className="text-slate-800 dark:text-slate-200 text-xs sm:text-sm leading-relaxed">
              {ideia.problema}
            </p>
          </div>

          {/* Proposta / Ideia de Solução */}
          <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50 space-y-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
              Sugestão / Ideia Prática Proposta
            </span>
            <p className="text-slate-800 dark:text-slate-200 text-xs sm:text-sm leading-relaxed font-medium">
              {ideia.ideia}
            </p>
          </div>

          {/* Área de Avaliação e Ação Tomada */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-indigo-500" />
                <span>Gestão da Ideia (Status e Ação Operacional)</span>
              </span>

              {canManage && !isEditingStatus && (
                <button
                  type="button"
                  onClick={() => setIsEditingStatus(true)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white transition-all cursor-pointer flex items-center gap-1"
                >
                  <Edit3 size={12} />
                  <span>Atualizar Status</span>
                </button>
              )}
            </div>

            {!isEditingStatus ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-semibold">Status atual:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
                    {cfg.label}
                  </span>
                </div>

                {ideia.acaoTomada ? (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Observações / Ação Realizada:</span>
                    <p className="text-slate-700 dark:text-slate-300 italic">{ideia.acaoTomada}</p>
                    {ideia.responsavelAcao && (
                      <span className="text-[10px] text-slate-400 block mt-1">Responsável: {ideia.responsavelAcao}</span>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-400 italic text-[11px]">
                    Nenhuma ação gerencial ou observação registrada até o momento.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-1 animate-fade-in">
                {/* Seletor de Status Padronizado */}
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Novo Status da Ideia:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {(['NOVA', 'EM_ANALISE', 'APROVADA', 'EM_IMPLANTACAO', 'IMPLEMENTADA', 'NAO_APROVADA'] as const).map(st => {
                      const c = STATUS_CONFIG[st];
                      const isSel = selectedStatus === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setSelectedStatus(st)}
                          className={`p-2 rounded-xl text-xs font-bold transition-all border text-left cursor-pointer flex items-center justify-between ${
                            isSel 
                              ? `${c.badgeBg} ${c.badgeText} ${c.badgeBorder} ring-2 ring-amber-500/30 font-black`
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span>{c.label}</span>
                          {isSel && <Check size={13} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Observações / Ação Tomada:
                  </label>
                  <textarea
                    rows={2}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Descreva a decisão tomada, prazos ou o plano de implantação..."
                    className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingStatus(false)}
                    className="px-3 py-1.5 text-slate-500 hover:bg-slate-200/50 dark:hover:bg-slate-700 rounded-xl font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSalvarStatus}
                    className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <span>{isSaving ? 'Salvando...' : 'Confirmar Alteração'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 mt-5 border-t border-slate-100 dark:border-slate-800 text-xs">
          {canManage ? (
            <button
              type="button"
              onClick={handleDelete}
              className="px-3.5 py-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl font-bold transition cursor-pointer flex items-center gap-1.5"
            >
              <Trash2 size={14} />
              <span>Excluir Ideia</span>
            </button>
          ) : <div />}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl font-bold transition cursor-pointer"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};

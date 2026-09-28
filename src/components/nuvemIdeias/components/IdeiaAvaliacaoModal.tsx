import React, { useState } from 'react';
import { NuvemIdeiaItem, IdeiaStatus } from '../../../types';
import { STATUS_CONFIG } from '../types';
import { X, CheckCircle2, AlertCircle, Clock, XCircle, ShieldCheck } from 'lucide-react';

interface IdeiaAvaliacaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  ideia: NuvemIdeiaItem | null;
  onSave: (updated: Partial<NuvemIdeiaItem>) => Promise<void>;
  currentUserName: string;
}

export const IdeiaAvaliacaoModal: React.FC<IdeiaAvaliacaoModalProps> = ({
  isOpen,
  onClose,
  ideia,
  onSave,
  currentUserName
}) => {
  if (!isOpen || !ideia) return null;

  const [status, setStatus] = useState<IdeiaStatus>(ideia.status || 'EM_ANALISE');
  const [acaoTomada, setAcaoTomada] = useState<string>(ideia.acaoTomada || '');
  const [responsavelAcao, setResponsavelAcao] = useState<string>(ideia.responsavelAcao || currentUserName);
  const [dataAplicacao, setDataAplicacao] = useState<string>(
    ideia.dataAplicacao || new Date().toISOString().split('T')[0]
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        status,
        acaoTomada: acaoTomada.trim(),
        responsavelAcao: responsavelAcao.trim(),
        dataAplicacao: status === 'APLICADA' || status === 'EM_IMPLANTACAO' ? dataAplicacao : undefined
      });
      onClose();
    } catch (err) {
      console.error('Erro ao salvar avaliação da ideia:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                Avaliação & Ação da Ideia
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proposta por <strong className="text-slate-700 dark:text-slate-300">{ideia.colaborador}</strong> em {ideia.data.split('-').reverse().join('/')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[calc(85vh-8rem)] overflow-y-auto custom-scroll">
          
          {/* Card Resumo do Problema e da Ideia */}
          <div className="p-4 rounded-2xl bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Problema / Oportunidade Identificada
              </span>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                {ideia.problema}
              </p>
            </div>
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Ideia / Solução Proposta
              </span>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                {ideia.ideia}
              </p>
            </div>
            <div className="flex items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Setor: <strong className="text-slate-700 dark:text-slate-300">{ideia.setor}</strong></span>
              <span>•</span>
              <span>Benefício: <strong className="text-slate-700 dark:text-slate-300">{ideia.beneficioEsperado}</strong></span>
            </div>
          </div>

          {/* Seleção do Novo Status */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
              Status da Avaliação Gerencial *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('EM_ANALISE')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-bold transition-all ${
                  status === 'EM_ANALISE'
                    ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Clock size={18} className="mb-1 text-amber-500" />
                <span>Em Análise</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('APLICADA')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-bold transition-all ${
                  status === 'APLICADA'
                    ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                }`}
              >
                <CheckCircle2 size={18} className="mb-1 text-emerald-500" />
                <span>Aplicada</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('EM_IMPLANTACAO')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-bold transition-all ${
                  status === 'EM_IMPLANTACAO'
                    ? 'border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                }`}
              >
                <AlertCircle size={18} className="mb-1 text-blue-500" />
                <span>Em Implantação</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('RECUSADA')}
                className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-xs font-bold transition-all ${
                  status === 'RECUSADA'
                    ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-400'
                }`}
              >
                <XCircle size={18} className="mb-1 text-rose-500" />
                <span>Não Aplicada</span>
              </button>
            </div>
          </div>

          {/* O que foi feito / Ação Tomada */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              O que foi feito / Ação Tomada pela Gestão *
            </label>
            <textarea
              required
              rows={4}
              value={acaoTomada}
              onChange={(e) => setAcaoTomada(e.target.value)}
              placeholder={
                status === 'APLICADA'
                  ? 'Descreva a ação prática executada, mudanças no processo, instalação física realizada...'
                  : status === 'RECUSADA'
                  ? 'Descreva a justificativa operacional, técnica ou financeira pela qual a ideia não pôde ser aplicada...'
                  : 'Descreva os testes em andamento ou o status da avaliação do comitê...'
              }
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all placeholder:text-slate-400 resize-none"
            />
          </div>

          {/* Linha com Responsável e Data de Aplicação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Responsável pela Ação / Gestor
              </label>
              <input
                type="text"
                value={responsavelAcao}
                onChange={(e) => setResponsavelAcao(e.target.value)}
                placeholder="Ex: Supervisão de Armazém / Manutenção"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                Data da Ação / Aplicação
              </label>
              <input
                type="date"
                value={dataAplicacao}
                onChange={(e) => setDataAplicacao(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Botões do Rodapé */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || !acaoTomada.trim()}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
            >
              {isSaving ? 'Salvando...' : 'Salvar Ação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

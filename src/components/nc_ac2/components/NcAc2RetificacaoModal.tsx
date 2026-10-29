import React, { useState } from 'react';
import { X, FileSignature, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { NcAc2Record, NcAc2RetificacaoItem } from '../../../types/ncAc2Types';

interface NcAc2RetificacaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: NcAc2Record;
  currentUserName: string;
  onSaveRetificacao: (item: NcAc2RetificacaoItem) => Promise<void>;
}

export const NcAc2RetificacaoModal: React.FC<NcAc2RetificacaoModalProps> = ({
  isOpen,
  onClose,
  record,
  currentUserName,
  onSaveRetificacao
}) => {
  const [campoAfetado, setCampoAfetado] = useState('Observação Complementar de Auditoria');
  const [motivo, setMotivo] = useState('');
  const [descricaoAlteracao, setDescricaoAlteracao] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [erroMsg, setErroMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroMsg(null);

    const cleanMotivo = motivo.trim();
    const cleanDesc = descricaoAlteracao.trim();

    if (cleanMotivo.length < 15) {
      setErroMsg('O motivo formal deve conter no mínimo 15 caracteres justificando o aditivo.');
      return;
    }

    if (cleanDesc.length < 15) {
      setErroMsg('A descrição do aditivo deve conter no mínimo 15 caracteres.');
      return;
    }

    const novoAditivo: NcAc2RetificacaoItem = {
      id: `ret_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      dataHora: new Date().toISOString(),
      responsavel: currentUserName || 'Auditor SGQ',
      campoAfetado,
      motivo: cleanMotivo,
      descricaoAlteracao: cleanDesc
    };

    try {
      setIsSaving(true);
      await onSaveRetificacao(novoAditivo);
      onClose();
    } catch (err: any) {
      setErroMsg(err?.message || 'Falha ao registrar o aditivo de retificação.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Cabeçalho */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400">
              <FileSignature size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Emitir Aditivo Formal de Retificação
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  SGQ Pós-Encerramento
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Ocorrência: <strong className="font-mono text-slate-700 dark:text-slate-300">{record.numRegistro}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Conteúdo do Formulário */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {erroMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{erroMsg}</span>
            </div>
          )}

          {/* Aviso Institucional de Integridade */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>Garantia de Rastreabilidade e Preservação Histórica</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              O registro original de encerramento permanece 100% inalterado. Este aditivo será gravado de forma indelével na trilha de auditoria e exportado na seção oficial de retificações do Dossiê PDF.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Responsável pelo Aditivo
              </label>
              <input
                type="text"
                readOnly
                value={currentUserName || 'Auditor SGQ'}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium cursor-not-allowed text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data e Horário
              </label>
              <input
                type="text"
                readOnly
                value={new Date().toLocaleString('pt-BR')}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-mono text-xs cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-xs">
              Campo ou Seção Afetada
            </label>
            <select
              value={campoAfetado}
              onChange={(e) => setCampoAfetado(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
            >
              <option value="Observação Complementar de Auditoria">Observação Complementar de Auditoria</option>
              <option value="Evidência Suplementar de Eficácia">Evidência Suplementar de Eficácia</option>
              <option value="Nota Técnica de Homologação SGQ">Nota Técnica de Homologação SGQ</option>
              <option value="Atualização de Documento de Contraprova">Atualização de Documento de Contraprova</option>
              <option value="Retificação Formal de Histórico">Retificação Formal de Histórico</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-xs">
              Motivo Formal da Retificação <span className="text-rose-500">* (mínimo 15 caracteres)</span>
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Auditoria pós-encerramento identificou necessidade de anexar laudo complementar..."
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              {motivo.length}/15 caracteres mínimos
            </span>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1 text-xs">
              Descrição Detalhada do Aditivo <span className="text-rose-500">* (mínimo 15 caracteres)</span>
            </label>
            <textarea
              rows={3}
              value={descricaoAlteracao}
              onChange={(e) => setDescricaoAlteracao(e.target.value)}
              placeholder="Descreva integralmente os fatos, documentos ou notas técnicas adicionadas ao dossiê..."
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-none resize-none"
            />
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              {descricaoAlteracao.length}/15 caracteres mínimos
            </span>
          </div>

          {/* Rodapé com Ações */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || motivo.trim().length < 15 || descricaoAlteracao.trim().length < 15}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving ? <Loader2 size={14} className="animate-spin" /> : <FileSignature size={14} />}
              <span>Homologar Aditivo</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


// src/components/classificacao/components/NovaQualilabSugestaoModal.tsx
// Modal de Cadastro de Nova Sugestão ou Melhoria Exclusivo do Registro Operacional (QUALILAB)

import React, { useState } from 'react';
import { Lightbulb, X, Send, AlertTriangle } from 'lucide-react';
import { QualilabSugestao, QualilabLogAcao, QUALILAB_ONDE_SE_APLICA_PRESETS } from '../qualilabTypes';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface NovaQualilabSugestaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (sugestao: Omit<QualilabSugestao, 'id'> & { id?: string }) => Promise<void>;
  onRegistrarLog?: (acao: QualilabLogAcao, titulo: string, detalhes?: string) => void;
}

export const NovaQualilabSugestaoModal: React.FC<NovaQualilabSugestaoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onRegistrarLog
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';

  const [sugestaoTexto, setSugestaoTexto] = useState('');
  const [ondeSeAplica, setOndeSeAplica] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSugestaoTexto('');
    setOndeSeAplica('');
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sugestaoTexto.trim()) {
      setErrorMsg('Por favor, informe a descrição da sua sugestão ou melhoria.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);

      const agora = new Date();
      const dia = String(agora.getDate()).padStart(2, '0');
      const mes = String(agora.getMonth() + 1).padStart(2, '0');
      const ano = agora.getFullYear();
      const horas = String(agora.getHours()).padStart(2, '0');
      const minutos = String(agora.getMinutes()).padStart(2, '0');

      const dataStr = `${dia}/${mes}/${ano}`;
      const horaStr = `${horas}:${minutos}`;
      const dataHoraIso = agora.toISOString();

      await onSave({
        sugestao: sugestaoTexto.trim(),
        ondeSeAplica: ondeSeAplica.trim() || 'Geral do Registro Operacional',
        status: 'PENDENTE',
        criadoPor: currentUserName,
        data: dataStr,
        hora: horaStr,
        dataHoraIso
      });

      if (onRegistrarLog) {
        onRegistrarLog(
          'SUGESTAO',
          'Nova Sugestão de Melhoria Criada',
          `Autor: ${currentUserName} | Local: ${ondeSeAplica || 'Geral'} | Resumo: ${sugestaoTexto.trim().slice(0, 70)}...`
        );
      }

      notify.success({
        title: 'Sugestão Registrada com Sucesso!',
        message: 'Sua ideia foi enviada para a equipe do Registro Operacional.'
      });

      handleClose();
    } catch (err: any) {
      console.error('Erro ao cadastrar sugestão:', err);
      setErrorMsg('Ocorreu um erro ao salvar a sugestão. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-xs select-none animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-5 sm:p-6 text-slate-800 dark:text-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Glow sutil */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lightbulb size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Nova Sugestão — Registro Operacional
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Compartilhe melhorias para os fluxos do QUALILAB e Classificação
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mensagem de Erro */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Identificação Automática do Autor */}
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
            <span>Identificação do Autor:</span>
            <span className="font-bold text-slate-900 dark:text-white font-mono bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              {currentUserName}
            </span>
          </div>

          {/* Onde se Aplica (Presets e Livre) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Onde se Aplica:
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {QUALILAB_ONDE_SE_APLICA_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setOndeSeAplica(p)}
                  className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                    ondeSeAplica === p
                      ? 'bg-amber-500 text-slate-950 border-amber-600 font-bold'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

            <input
              type="text"
              placeholder="Ou digite o setor, processo ou tela específica..."
              value={ondeSeAplica}
              onChange={(e) => setOndeSeAplica(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 transition"
            />
          </div>

          {/* Descrição da Sugestão */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Descrição da Sugestão ou Melhoria: <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              placeholder="Descreva de forma simples e clara qual ajuste, melhoria ou facilidade você sugere para o Registro Operacional..."
              value={sugestaoTexto}
              onChange={(e) => setSugestaoTexto(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 transition resize-none leading-relaxed"
            />
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !sugestaoTexto.trim()}
              className="px-4.5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-md shadow-amber-500/20 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send size={13} />
              <span>{isSubmitting ? 'Enviando...' : 'Registrar Sugestão'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

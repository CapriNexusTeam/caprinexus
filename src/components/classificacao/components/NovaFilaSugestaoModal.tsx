// src/components/classificacao/components/NovaFilaSugestaoModal.tsx
// Modal de Cadastro de Nova Sugestão ou Melhoria Exclusivo da Fila de Maquinação

import React, { useState } from 'react';
import { Lightbulb, X, Send, AlertTriangle } from 'lucide-react';
import { FilaSugestao, FilaLogAcao } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface NovaFilaSugestaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (sugestao: Omit<FilaSugestao, 'id'> & { id?: string }) => Promise<void>;
  onRegistrarLog?: (acao: FilaLogAcao, titulo: string, detalhes?: string) => void;
}

const ONDE_SE_APLICA_PRESETS = [
  'Sequenciamento da Fila',
  'Alimentação de Moegas',
  'Prazos e Previsões (PCP)',
  'Parâmetros de Máquina',
  'Produtividade Diária',
  'Simulador de Clientes',
  'Geral da Fila'
];

export const NovaFilaSugestaoModal: React.FC<NovaFilaSugestaoModalProps> = ({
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

      const now = new Date();
      const dia = String(now.getDate()).padStart(2, '0');
      const mes = String(now.getMonth() + 1).padStart(2, '0');
      const ano = now.getFullYear();
      const horas = String(now.getHours()).padStart(2, '0');
      const minutos = String(now.getMinutes()).padStart(2, '0');

      const dataFormatada = `${dia}/${mes}/${ano}`;
      const horaFormatada = `${horas}:${minutos}`;
      const dataHoraIso = now.toISOString();

      const novaSugestao: Omit<FilaSugestao, 'id'> & { id?: string } = {
        sugestao: sugestaoTexto.trim(),
        ondeSeAplica: ondeSeAplica.trim() || 'Geral da Fila',
        status: 'PENDENTE',
        criadoPor: currentUserName,
        data: dataFormatada,
        hora: horaFormatada,
        dataHoraIso
      };

      await onSave(novaSugestao);

      if (onRegistrarLog) {
        onRegistrarLog(
          'SUGESTAO',
          'Nova sugestão registrada na Fila',
          `"${sugestaoTexto.trim().substring(0, 50)}..." | Onde: ${novaSugestao.ondeSeAplica}`
        );
      }

      notify.success({
        title: 'Sugestão Registrada',
        message: 'Sua sugestão para a Fila de Maquinação foi gravada com sucesso!'
      });
      handleClose();
    } catch (err: any) {
      console.error('Erro ao salvar sugestão:', err);
      setErrorMsg(err.message || 'Falha ao gravar sugestão no banco de dados.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
              <Lightbulb size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-wide text-slate-900 dark:text-white uppercase">
                NOVA SUGESTÃO OU MELHORIA
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Fila de Maquinação &bull; Registrado por: <strong className="text-amber-600 dark:text-amber-400">{currentUserName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertTriangle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Campo 1: Sugestão / Ideia / Melhoria */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Sugestão / Ideia / Melhoria <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={4}
              value={sugestaoTexto}
              onChange={(e) => setSugestaoTexto(e.target.value)}
              placeholder="Ex: Sugiro priorizar guias do mesmo certificado para evitar limpezas repetidas de linha..."
              required
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition resize-y min-h-[90px]"
            />
          </div>

          {/* Campo 2: Onde se Aplica */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Onde se Aplica
            </label>
            <input
              type="text"
              value={ondeSeAplica}
              onChange={(e) => setOndeSeAplica(e.target.value)}
              placeholder="Ex: Sequenciamento da Fila, Moegas, Prazos..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs sm:text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition"
            />

            {/* Atalhos Rápidos */}
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-0.5">
                Atalhos:
              </span>
              {ONDE_SE_APLICA_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setOndeSeAplica(preset)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer select-none ${
                    ondeSeAplica === preset
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Identificação Automática */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Autor: <strong className="text-slate-700 dark:text-slate-200">{currentUserName}</strong></span>
            <span>Status inicial: <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold uppercase text-[9px]">Pendente</span></span>
          </div>

          {/* Botões de Ação */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-amber-600 hover:bg-amber-500 shadow-md shadow-amber-600/25 transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>Salvando...</>
              ) : (
                <>
                  <Send size={14} />
                  <span>Registrar Sugestão</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

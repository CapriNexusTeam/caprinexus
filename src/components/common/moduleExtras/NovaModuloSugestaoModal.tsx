// src/components/common/moduleExtras/NovaModuloSugestaoModal.tsx
// Modal de Cadastro de Nova Sugestão ou Melhoria Padronizado

import React, { useState } from 'react';
import { Lightbulb, X, Send } from 'lucide-react';
import { ModuloSugestao } from './types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

export interface NovaModuloSugestaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }) => Promise<void>;
  ondeSeAplicaPresets: string[];
  areaName: string;
}

export const NovaModuloSugestaoModal: React.FC<NovaModuloSugestaoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  ondeSeAplicaPresets,
  areaName
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();
  const currentUserName = user?.username || user?.email?.split('@')[0] || 'Operador';

  const [sugestaoTexto, setSugestaoTexto] = useState('');
  const [ondeSeAplica, setOndeSeAplica] = useState(ondeSeAplicaPresets[0] || 'Geral');
  const [isCustomOnde, setIsCustomOnde] = useState(false);
  const [customOnde, setCustomOnde] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setSugestaoTexto('');
    setOndeSeAplica(ondeSeAplicaPresets[0] || 'Geral');
    setIsCustomOnde(false);
    setCustomOnde('');
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sugestaoTexto.trim()) {
      setErrorMsg('Por favor, descreva detalhadamente sua sugestão ou melhoria.');
      return;
    }

    const areaAlvo = isCustomOnde ? (customOnde.trim() || 'Geral') : ondeSeAplica;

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

      const novaSugestao: Omit<ModuloSugestao, 'id'> & { id?: string } = {
        sugestao: sugestaoTexto.trim(),
        ondeSeAplica: areaAlvo,
        status: 'PENDENTE',
        criadoPor: currentUserName,
        data: dataFormatada,
        hora: horaFormatada,
        dataHoraIso
      };

      await onSave(novaSugestao);

      notify.success({
        title: 'Sugestão Registrada',
        message: `Sua sugestão para ${areaName} foi gravada com sucesso!`
      });
      handleClose();
    } catch (err: any) {
      console.error('Erro ao salvar sugestão:', err);
      setErrorMsg(err.message || 'Falha ao gravar sugestão no sistema.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 dark:from-slate-950 dark:to-slate-900 p-5 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Lightbulb size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-white tracking-tight">
                Nova Sugestão ou Melhoria
              </h3>
              <p className="text-xs text-amber-300 font-medium truncate max-w-[280px]">
                {areaName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Autor */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">Autor do Envio:</span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono">
              {currentUserName}
            </span>
          </div>

          {/* Onde se aplica */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Onde se Aplica / Tópico
            </label>
            {!isCustomOnde ? (
              <div className="space-y-1.5">
                <select
                  value={ondeSeAplica}
                  onChange={(e) => {
                    if (e.target.value === 'OUTRO') {
                      setIsCustomOnde(true);
                    } else {
                      setOndeSeAplica(e.target.value);
                    }
                  }}
                  className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                >
                  {ondeSeAplicaPresets.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                  <option value="OUTRO">+ Outro setor/tópico específico...</option>
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customOnde}
                  onChange={(e) => setCustomOnde(e.target.value)}
                  placeholder="Especifique o setor ou processo..."
                  className="flex-1 px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomOnde(false);
                    setCustomOnde('');
                  }}
                  className="px-2.5 py-2 rounded-xl text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Voltar
                </button>
              </div>
            )}
          </div>

          {/* Descrição */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Descrição da Sugestão / Oportunidade de Melhoria *
            </label>
            <textarea
              rows={4}
              value={sugestaoTexto}
              onChange={(e) => {
                setSugestaoTexto(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="Descreva de forma clara a sugestão, benefício operacional esperado e detalhes..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/30 resize-none"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0"></span>
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-bold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !sugestaoTexto.trim()}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 transition shadow-md shadow-amber-500/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5"
            >
              <Send size={14} />
              <span>{isSubmitting ? 'Gravando...' : 'Enviar Sugestão'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

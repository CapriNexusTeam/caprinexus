// src/components/controleGoteiras/components/NovoRegistroChuvaModal.tsx
// Modal de Apontamento Pluviométrico (Registro de Volume de Chuva em mm)

import React, { useState, useEffect } from 'react';
import { 
  X, 
  CloudRain, 
  Calendar, 
  Clock, 
  Droplets, 
  ShieldAlert, 
  User, 
  Building2, 
  Check, 
  AlertTriangle,
  Flame,
  FileText
} from 'lucide-react';
import { PluviometroRegistro, IntensidadeChuva } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

interface NovoRegistroChuvaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (registro: Omit<PluviometroRegistro, 'id'> & { id?: string }) => Promise<void>;
  editingRecord?: PluviometroRegistro | null;
  proximoNumero?: number;
}

export const NovoRegistroChuvaModal: React.FC<NovoRegistroChuvaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord,
  proximoNumero = 1
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const [volumeMm, setVolumeMm] = useState<number | ''>('');
  const [duracaoHoras, setDuracaoHoras] = useState<number | ''>('');
  const [duracaoMinutos, setDuracaoMinutos] = useState<number | ''>('');
  const [observacoes, setObservacoes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      if (editingRecord) {
        setVolumeMm(editingRecord.volumeMm);
        if (typeof editingRecord.duracaoHoras === 'number') {
          const h = Math.floor(editingRecord.duracaoHoras);
          const m = Math.round((editingRecord.duracaoHoras - h) * 60);
          setDuracaoHoras(h > 0 ? h : '');
          setDuracaoMinutos(m > 0 ? m : '');
        } else {
          setDuracaoHoras('');
          setDuracaoMinutos('');
        }
        setObservacoes(editingRecord.observacoes || '');
      } else {
        setVolumeMm('');
        setDuracaoHoras('');
        setDuracaoMinutos('');
        setObservacoes('');
      }
    }
  }, [isOpen, editingRecord]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (volumeMm === '' || Number(volumeMm) < 0) {
      notify.warning('Informe um volume de chuva válido em milímetros (mm).', 'Volume Obrigatório');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const currentData = editingRecord?.data || now.toISOString().split('T')[0];
      const currentHora = editingRecord?.hora || now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const currentResponsavel = user?.username || user?.email || editingRecord?.responsavel || 'Operador';
      
      const totalDuracao = (Number(duracaoHoras) || 0) + (Number(duracaoMinutos) || 0) / 60;

      await onSave({
        id: editingRecord ? editingRecord.id : `PLUV-${now.getFullYear()}-${String(proximoNumero).padStart(3, '0')}`,
        data: currentData,
        hora: currentHora,
        volumeMm: Number(volumeMm),
        duracaoHoras: totalDuracao > 0 ? Math.round(totalDuracao * 100) / 100 : undefined,
        intensidade: editingRecord?.intensidade || 'MODERADA',
        observacoes: observacoes.trim(),
        responsavel: currentResponsavel,
        unidade: 'Ourinhos',
        goteirasNotadas: undefined,
        criadoEm: editingRecord?.criadoEm || now.toISOString(),
        atualizadoEm: now.toISOString(),
        criadoPor: currentResponsavel
      });
      onClose();
    } catch (err: any) {
      console.error('Erro ao salvar registro pluviométrico:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-md shrink-0">
              <CloudRain size={24} className="text-white" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                {editingRecord ? 'Editar Apontamento Pluviométrico' : 'Novo Apontamento de Chuva'}
              </h3>
              <p className="text-xs text-blue-100">
                Lançamento rápido de precipitação (Estação Pluviométrica)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          
          {/* Linha 1: Volume de Chuva Médio (Destaque Principal) */}
          <div className="bg-blue-50/70 dark:bg-blue-950/30 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
            <label className="block text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 mb-1.5 flex items-center gap-1.5">
              <Droplets size={16} className="text-blue-600 dark:text-blue-400" />
              <span>Volume de Chuva Médio (mm) *</span>
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                step="0.1"
                min="0"
                value={volumeMm}
                onChange={(e) => setVolumeMm(e.target.value === '' ? '' : parseFloat(e.target.value))}
                placeholder="Ex: 24.5"
                required
                autoFocus
                className="w-full text-2xl sm:text-3xl font-black font-mono px-4 py-2 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 rounded-xl text-blue-900 dark:text-blue-100 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <span className="absolute right-4 font-black text-sm text-blue-600 dark:text-blue-400">
                MILÍMETROS
              </span>
            </div>
            <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-1.5">
              1 mm medido equivale a 1 litro de água acumulado por m² de cobertura.
            </p>
          </div>

          {/* Linha 2: Duração da Chuva (Horas e Minutos) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Clock size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Duração da Chuva (Horas / Minutos)</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={duracaoHoras}
                  onChange={(e) => setDuracaoHoras(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none pr-14"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                  horas
                </span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="59"
                  step="1"
                  value={duracaoMinutos}
                  onChange={(e) => setDuracaoMinutos(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  placeholder="0"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none pr-14"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none">
                  min
                </span>
              </div>
            </div>
          </div>

          {/* Linha 3: Observações de Campo */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
              <FileText size={14} className="text-cyan-600 dark:text-cyan-400" />
              <span>Observações</span>
            </label>
            <textarea
              rows={3}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Chuva acompanhada de vento moderado, sem transbordo de calhas..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Botões do Rodapé */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-black rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white shadow-md shadow-blue-500/20 active:scale-95 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check size={16} />
              <span>{isSubmitting ? 'Gravando...' : 'Lançar Registro'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

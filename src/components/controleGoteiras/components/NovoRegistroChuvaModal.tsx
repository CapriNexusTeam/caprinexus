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
  const [data, setData] = useState<string>('');
  const [hora, setHora] = useState<string>('');
  const [duracaoHoras, setDuracaoHoras] = useState<number | ''>('');
  const [intensidade, setIntensidade] = useState<IntensidadeChuva>('MODERADA');
  const [observacoes, setObservacoes] = useState<string>('');
  const [responsavel, setResponsavel] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      const now = new Date();
      const todayYmd = now.toISOString().split('T')[0];
      const nowHhMm = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      if (editingRecord) {
        setVolumeMm(editingRecord.volumeMm);
        setData(editingRecord.data || todayYmd);
        setHora(editingRecord.hora || nowHhMm);
        setDuracaoHoras(editingRecord.duracaoHoras ?? '');
        setIntensidade(editingRecord.intensidade || 'MODERADA');
        setObservacoes(editingRecord.observacoes || '');
        setResponsavel(editingRecord.responsavel || user?.username || user?.email || 'Operador');
      } else {
        setVolumeMm('');
        setData(todayYmd);
        setHora(nowHhMm);
        setDuracaoHoras(1);
        setIntensidade('MODERADA');
        setObservacoes('');
        setResponsavel(user?.username || user?.email?.split('@')[0] || 'Operador');
      }
    }
  }, [isOpen, editingRecord, user]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (volumeMm === '' || Number(volumeMm) < 0) {
      notify.warning('Informe um volume de chuva válido em milímetros (mm).', 'Volume Obrigatório');
      return;
    }

    if (!data) {
      notify.warning('Selecione a data da medição pluviométrica.', 'Data Obrigatória');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        id: editingRecord ? editingRecord.id : `PLUV-${new Date().getFullYear()}-${String(proximoNumero).padStart(3, '0')}`,
        data,
        hora: hora || undefined,
        volumeMm: Number(volumeMm),
        duracaoHoras: duracaoHoras !== '' ? Number(duracaoHoras) : undefined,
        intensidade,
        observacoes: observacoes.trim(),
        responsavel: responsavel.trim() || 'Operador',
        unidade: 'Matriz Capricornio',
        goteirasNotadas: undefined,
        criadoEm: editingRecord?.criadoEm || new Date().toISOString(),
        atualizadoEm: new Date().toISOString(),
        criadoPor: editingRecord?.criadoPor || user?.username || user?.email || 'Operador'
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
                {editingRecord ? 'Editar Apontamento Pluviométrico' : 'Novo Registro de Chuva (Pluviômetro)'}
              </h3>
              <p className="text-xs text-blue-100">
                Lançamento oficial de precipitação para controle de telhado e goteiras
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
          
          {/* Linha 1: Volume de Chuva (Destaque Principal) */}
          <div className="bg-blue-50/70 dark:bg-blue-950/30 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
            <label className="block text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 mb-1.5 flex items-center gap-1.5">
              <Droplets size={16} className="text-blue-600 dark:text-blue-400" />
              <span>Volume de Chuva Medido (mm) *</span>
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
              1 mm de chuva no pluviômetro equivale a 1 litro de água por m² de telhado.
            </p>
          </div>

          {/* Linha 2: Data, Hora e Duração */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data do Evento *
              </label>
              <div className="relative">
                <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Hora de Início
              </label>
              <div className="relative">
                <Clock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Duração (horas)
              </label>
              <input
                type="number"
                step="0.5"
                min="0.1"
                value={duracaoHoras}
                onChange={(e) => setDuracaoHoras(e.target.value === '' ? '' : parseFloat(e.target.value))}
                placeholder="Ex: 2"
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Linha 3: Intensidade da Chuva */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Intensidade da Chuva
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['FRACA', 'MODERADA', 'FORTE', 'TEMPESTADE'] as IntensidadeChuva[]).map((intens) => {
                const isSelected = intensidade === intens;
                const labels: Record<IntensidadeChuva, string> = {
                  FRACA: 'Garoa / Fraca',
                  MODERADA: 'Moderada',
                  FORTE: 'Chuva Forte',
                  TEMPESTADE: 'Tempestade'
                };
                const colors: Record<IntensidadeChuva, string> = {
                  FRACA: 'bg-emerald-600 text-white border-emerald-600',
                  MODERADA: 'bg-blue-600 text-white border-blue-600',
                  FORTE: 'bg-amber-600 text-white border-amber-600',
                  TEMPESTADE: 'bg-rose-600 text-white border-rose-600'
                };

                return (
                  <button
                    key={intens}
                    type="button"
                    onClick={() => setIntensidade(intens)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                      isSelected 
                        ? `${colors[intens]} shadow-md`
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {labels[intens]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Linha 4: Observações de Campo */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observações Operacionais
            </label>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Vento forte no sentido sul-norte, calhas da Moega transbordaram levemente, etc..."
              className="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Linha 6: Responsável */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="flex items-center gap-1.5 font-medium">
              <User size={13} className="text-blue-500" />
              Responsável: <strong className="text-slate-700 dark:text-slate-300">{responsavel}</strong>
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <Building2 size={13} className="text-blue-500" />
              Unidade: <strong className="text-slate-700 dark:text-slate-300">Matriz Capricornio</strong>
            </span>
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
              <span>{isSubmitting ? 'Gravando...' : 'Salvar Registro Pluviométrico'}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

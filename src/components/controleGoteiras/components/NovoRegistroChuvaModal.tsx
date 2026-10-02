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

  const [data, setData] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [hora, setHora] = useState<string>(() => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
  const [volumeInput, setVolumeInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      if (editingRecord) {
        setData(editingRecord.data || new Date().toISOString().split('T')[0]);
        setHora(editingRecord.hora || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        setVolumeInput(editingRecord.volumeMm !== undefined ? String(editingRecord.volumeMm) : '');
      } else {
        const now = new Date();
        setData(now.toISOString().split('T')[0]);
        setHora(now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
        setVolumeInput('');
      }
    }
  }, [isOpen, editingRecord]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedVolume = parseFloat(volumeInput.replace(',', '.'));
    if (!volumeInput.trim() || isNaN(parsedVolume) || parsedVolume < 0) {
      notify.warning('Informe um volume de chuva válido em milímetros (mm).', 'Volume Obrigatório');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const currentResponsavel = user?.username || user?.email || editingRecord?.responsavel || 'Operador';

      await onSave({
        id: editingRecord ? editingRecord.id : `PLUV-${now.getFullYear()}-${String(proximoNumero).padStart(3, '0')}`,
        data: data || now.toISOString().split('T')[0],
        hora: hora || now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        volumeMm: parsedVolume,
        intensidade: editingRecord?.intensidade || 'MODERADA',
        observacoes: editingRecord?.observacoes || '',
        unidade: 'Ourinhos',
        criadoEm: editingRecord?.criadoEm || now.toISOString(),
        atualizadoEm: now.toISOString(),
        criadoPor: currentResponsavel,
        responsavel: currentResponsavel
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
        className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden my-auto animate-scale-in"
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
                {editingRecord ? 'Editar Apontamento' : 'Novo Apontamento de Chuva'}
              </h3>
              <p className="text-xs text-blue-100">
                Registro de precipitação (mm)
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

        {/* Formulário Enxuto (Item 15: Somente Data, Hora e Volume Medido) */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          
          {/* Data e Hora */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Calendar size={13} className="text-blue-600 dark:text-blue-400" />
                <span>Data *</span>
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Clock size={13} className="text-cyan-600 dark:text-cyan-400" />
                <span>Hora *</span>
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Volume de Chuva Medido (Destaque Principal) */}
          <div className="bg-blue-50/70 dark:bg-blue-950/30 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/50">
            <label className="block text-xs font-black uppercase tracking-wider text-blue-900 dark:text-blue-300 mb-1.5 flex items-center gap-1.5">
              <Droplets size={16} className="text-blue-600 dark:text-blue-400" />
              <span>Volume Medido (mm) *</span>
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                inputMode="decimal"
                value={volumeInput}
                onKeyDown={(e) => {
                  // Permite teclas de navegação e controle
                  if (['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                    return;
                  }
                  // Permite atalhos (Ctrl/Cmd + C, V, A, X, Z)
                  if (e.ctrlKey || e.metaKey) {
                    return;
                  }
                  // Permite apenas um ponto ou vírgula caso ainda não exista no valor
                  if ((e.key === '.' || e.key === ',') && !volumeInput.includes('.') && !volumeInput.includes(',')) {
                    return;
                  }
                  // Bloqueia qualquer caractere que não seja número 0-9 (impede letras e caracteres inválidos - Item 5)
                  if (!/^[0-9]$/.test(e.key)) {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => {
                  // Sanitização estrita: aceita apenas dígitos e um separador decimal
                  const raw = e.target.value.replace(/[^0-9.,]/g, '').replace(',', '.');
                  const parts = raw.split('.');
                  const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                  setVolumeInput(clean);
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData.getData('text');
                  const raw = pasted.replace(/[^0-9.,]/g, '').replace(',', '.');
                  const parts = raw.split('.');
                  const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : raw;
                  if (clean) {
                    setVolumeInput(clean);
                  }
                }}
                placeholder="Ex: 24.5"
                required
                autoFocus
                className="w-full text-2xl sm:text-3xl font-black font-mono px-4 py-2 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 rounded-xl text-blue-900 dark:text-blue-100 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <span className="absolute right-4 font-black text-sm text-blue-600 dark:text-blue-400">
                MM
              </span>
            </div>
            <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-1.5">
              1 mm medido equivale a 1 litro de água acumulado por m² de cobertura.
            </p>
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

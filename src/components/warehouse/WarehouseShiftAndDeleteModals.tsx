import React, { useState, useMemo } from 'react';
import { ProductionEntry } from '../../types';
import {
  ShiftPreset,
  calculateDuration,
  timeToHours,
  hoursToTime
} from '../../services/warehouseData';
import { Clock, X, Trash2, Save } from 'lucide-react';

export interface EditShiftModalProps {
  preset: ShiftPreset;
  onClose: () => void;
  onSave: (updated: ShiftPreset) => void;
  onDelete?: (id: string, name: string) => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const DIAS_SEMANA_OPCOES = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export const EditShiftModal: React.FC<EditShiftModalProps> = ({
  preset,
  onClose,
  onSave,
  onDelete,
  addNotification,
}) => {
  const [name, setName] = useState(preset.name);
  const [entrada, setEntrada] = useState(preset.entrada);
  const [intervalo, setIntervalo] = useState(preset.intervalo);
  const [saida, setSaida] = useState(preset.saida);
  const [diasSemana, setDiasSemana] = useState<string[]>(preset.diasSemana || ['Seg', 'Ter', 'Qua', 'Qui', 'Sex']);

  const toggleDia = (dia: string) => {
    setDiasSemana(prev => prev.includes(dia) ? prev.filter(d => d !== dia) : [...prev, dia]);
  };

  const netTimeStr = useMemo(() => {
    const rawDur = calculateDuration(entrada, saida);
    const rawH = timeToHours(rawDur);
    const intH = timeToHours(intervalo);
    const netH = Math.max(0, rawH - intH);
    return hoursToTime(netH);
  }, [entrada, intervalo, saida]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      addNotification?.('Informe o nome da jornada / turno.', 'error');
      return;
    }

    const updated: ShiftPreset = {
      ...preset,
      name: name.trim(),
      badge: `${entrada} às ${saida}`,
      entrada,
      intervalo,
      saida,
      description: `Almoço/Pausa: ${intervalo} (Líq. ${netTimeStr})`,
      diasSemana,
    };

    onSave(updated);
    addNotification?.(`Jornada "${updated.name}" atualizada com sucesso!`, 'success');
  };

  return (
    <div
      style={{ zIndex: 999990 }}
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <Clock size={18} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Editar Dados da Jornada
              </h3>
              <p className="text-xs text-slate-400">
                Ajuste os horários de entrada, pausa, saída e dias da semana para esta escala.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Nome do Turno / Escala <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: 1º Turno, Turma 05:00, 2º Turno..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Entrada
              </label>
              <input
                type="time"
                required
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Almoço / Pausa
              </label>
              <input
                type="time"
                required
                value={intervalo}
                onChange={(e) => setIntervalo(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Saída
              </label>
              <input
                type="time"
                required
                value={saida}
                onChange={(e) => setSaida(e.target.value)}
                className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Dias da Semana Aplicáveis:
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DIAS_SEMANA_OPCOES.map(d => {
                const active = diasSemana.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDia(d)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-400'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Jornada Líquida Calculada:
            </span>
            <span className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-lg border border-emerald-300 dark:border-emerald-700">
              {netTimeStr}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {onDelete && preset.isCustom ? (
              <button
                type="button"
                onClick={() => onDelete(preset.id, preset.name)}
                className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} /> Excluir Jornada
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={15} /> Salvar Jornada
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export const DeleteConfirmModal: React.FC<{
  entry: ProductionEntry;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ entry, onClose, onConfirm }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-500 border border-rose-500/30 flex items-center justify-center mx-auto">
            <Trash2 size={24} />
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
              Confirmar Exclusão
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tem certeza que deseja excluir o apontamento operacional abaixo?
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700 text-left text-xs space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Atividade:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {entry.atividade}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Data:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {entry.data.split('-').reverse().join('/')}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Qtdd. Sacas:</span>
              <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                {entry.qtddSacas.toLocaleString('pt-BR')} sc
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400 font-medium">Guia / Lote:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                {entry.numGuia || '-'}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-1/2 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onConfirm();
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer w-1/2"
            >
              <Trash2 size={15} />
              Sim, Excluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

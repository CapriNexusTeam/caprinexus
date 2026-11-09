import React, { useState, useMemo } from 'react';
import { AlertTriangle, Clock, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { ProductionStopItem, ProductionStopType } from '../../types';
import {
  calculateStopDurationMinutes,
  formatStopDuration,
  stopMinutesToHHMM,
} from '../../services/warehouseData';
import { STOPPAGE_REASONS } from '../../services/warehouseEntryHelpers';

export interface ProductionStopsManagerProps {
  stops: ProductionStopItem[];
  onChange: (stops: ProductionStopItem[]) => void;
  legacyReason?: string;
  onLegacyReasonChange?: (reason: string) => void;
  readOnly?: boolean;
}

export const ProductionStopsManager: React.FC<ProductionStopsManagerProps> = ({
  stops = [],
  onChange,
  legacyReason,
  onLegacyReasonChange,
  readOnly = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(() => stops.length > 0 || Boolean(legacyReason));
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');
  const [stopType, setStopType] = useState<ProductionStopType>('Não Planejada');
  const [reason, setReason] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // Duração calculada em tempo real para a nova parada
  const calculatedDuration = useMemo(() => {
    if (!startTime || !endTime) return 0;
    return calculateStopDurationMinutes(startTime, endTime);
  }, [startTime, endTime]);

  // Totais consolidados das paradas adicionadas
  const { totalMinutes, unplannedMinutes, plannedMinutes } = useMemo(() => {
    let tot = 0;
    let unp = 0;
    let pln = 0;
    stops.forEach((s) => {
      const dur = s.durationMinutes || 0;
      tot += dur;
      if (s.type === 'Não Planejada') unp += dur;
      else pln += dur;
    });
    return {
      totalMinutes: tot,
      unplannedMinutes: unp,
      plannedMinutes: pln,
    };
  }, [stops]);

  const handleAddStop = () => {
    setValidationError(null);
    if (!startTime || !endTime) {
      setValidationError('Informe o horário de início e fim da parada.');
      return;
    }
    if (calculatedDuration <= 0) {
      setValidationError('A duração da parada deve ser maior que 0 minutos.');
      return;
    }
    const cleanReason = reason.trim().toUpperCase();
    if (!cleanReason) {
      setValidationError('Descreva o motivo ou justificativa da parada.');
      return;
    }

    const newStop: ProductionStopItem = {
      id: `stop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      startTime,
      endTime,
      durationMinutes: calculatedDuration,
      type: stopType,
      reason: cleanReason,
      createdAt: new Date().toISOString(),
    };

    const updated = [...stops, newStop];
    onChange(updated);

    // Atualiza motivo legado concatenado para compatibilidade
    if (onLegacyReasonChange) {
      const allReasons = updated.map((s) => s.reason).join(' | ');
      onLegacyReasonChange(allReasons);
    }

    // Reset dos campos do formulário
    setStartTime('');
    setEndTime('');
    setReason('');
    setValidationError(null);
  };

  const handleRemoveStop = (id: string) => {
    const updated = stops.filter((s) => s.id !== id);
    onChange(updated);
    if (onLegacyReasonChange) {
      const allReasons = updated.map((s) => s.reason).join(' | ');
      onLegacyReasonChange(allReasons || '');
    }
  };

  const handleToggleOpen = (open: boolean) => {
    setIsOpen(open);
    if (!open && stops.length === 0 && onLegacyReasonChange) {
      onLegacyReasonChange('');
    }
  };

  return (
    <div className="p-3 bg-slate-100 dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-3">
      {/* Cabeçalho com Toggle de Abertura */}
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isOpen}
            disabled={readOnly}
            onChange={(e) => handleToggleOpen(e.target.checked)}
            className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer border-slate-300 dark:border-slate-600"
          />
          <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5 uppercase tracking-wide">
            <span className="text-base leading-none">⏸️</span>
            <span>Registro de Paradas Operacionais</span>
          </span>
        </label>

        {stops.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
              {stops.length} parada(s) • {formatStopDuration(totalMinutes)}
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  onChange([]);
                  if (onLegacyReasonChange) onLegacyReasonChange('');
                }}
                className="text-[10px] text-red-500 hover:text-red-600 font-bold hover:underline cursor-pointer"
              >
                Limpar Tudo
              </button>
            )}
          </div>
        )}
      </div>

      {isOpen && (
        <div className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-700/60 animate-in fade-in duration-150">
          {/* Formulário de Adicionar Parada */}
          {!readOnly && (
            <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-amber-300 dark:border-amber-800/70 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Nova Interrupção / Parada Operacional</span>
                </span>

                {/* Seletor de Tipo: Não Planejada vs Planejada */}
                <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                  <button
                    type="button"
                    onClick={() => setStopType('Não Planejada')}
                    className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer flex items-center gap-1 ${
                      stopType === 'Não Planejada'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>🚨 Não Planejada</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStopType('Planejada')}
                    className={`px-2.5 py-1 rounded-md font-bold text-[11px] transition-all cursor-pointer flex items-center gap-1 ${
                      stopType === 'Planejada'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>📋 Planejada</span>
                  </button>
                </div>
              </div>

              {/* Linha de Horários e Duração Automática */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Hora de Início <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Hora de Fim <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>

                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex flex-col justify-center">
                  <span className="text-[9px] uppercase font-bold text-amber-700 dark:text-amber-400">
                    Duração Calculada (Auto)
                  </span>
                  <span className="text-xs font-black font-mono text-amber-900 dark:text-amber-200 mt-0.5">
                    {calculatedDuration > 0
                      ? `${formatStopDuration(calculatedDuration)} (${calculatedDuration} min)`
                      : '0 min (Informe início e fim)'}
                  </span>
                </div>
              </div>

              {/* Justificativa / Motivo livre em texto + Chips Rápidos */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    Justificativa / Motivo da Parada <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[9px] text-slate-400">
                    Texto livre ou selecione uma opção rápida:
                  </span>
                </div>

                {/* Chips de seleção rápida */}
                <div className="flex flex-wrap gap-1">
                  {STOPPAGE_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r.toUpperCase())}
                      className={`px-2 py-0.5 rounded text-[9.5px] font-medium transition-all cursor-pointer border ${
                        reason === r.toUpperCase()
                          ? 'bg-amber-600 text-white border-amber-600 font-bold'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-100/50'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                <div className="pt-1 flex gap-2">
                  <input
                    type="text"
                    placeholder="Descreva o motivo detalhado (ex: Troca de peneira, Falha no elevador 02, etc.)..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value.toUpperCase())}
                    className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium uppercase text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={handleAddStop}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 active:bg-amber-700 text-white font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs shrink-0"
                  >
                    <Plus size={14} />
                    <span>Adicionar Parada</span>
                  </button>
                </div>

                {validationError && (
                  <p className="text-[10px] font-bold text-red-500 flex items-center gap-1 mt-1">
                    <AlertCircle size={12} />
                    <span>{validationError}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Lista de Paradas Cadastradas */}
          {stops.length > 0 ? (
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Paradas Registradas neste Apontamento ({stops.length}):
              </span>

              <div className="space-y-1.5">
                {stops.map((stop, idx) => {
                  const isUnplanned = stop.type === 'Não Planejada';
                  return (
                    <div
                      key={stop.id || idx}
                      className={`p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all ${
                        isUnplanned
                          ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-900/60'
                          : 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-900/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border shrink-0 ${
                            isUnplanned
                              ? 'bg-rose-100 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700'
                              : 'bg-blue-100 dark:bg-blue-900/80 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-700'
                          }`}
                        >
                          {stop.type}
                        </span>

                        <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 shrink-0">
                          {stop.startTime} às {stop.endTime}
                        </span>

                        <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                          {formatStopDuration(stop.durationMinutes)}
                        </span>

                        <span
                          className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate"
                          title={stop.reason}
                        >
                          {stop.reason}
                        </span>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStop(stop.id)}
                          className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-100/50 dark:hover:bg-red-950/50 self-end sm:self-auto cursor-pointer"
                          title="Remover esta parada"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Resumo Final de Paradas */}
              <div className="p-2 bg-slate-200/70 dark:bg-slate-900/80 rounded-lg flex flex-wrap items-center justify-between text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                <span>Total de Paradas: {stops.length}</span>
                <div className="flex items-center gap-3">
                  {unplannedMinutes > 0 && (
                    <span className="text-rose-600 dark:text-rose-400">
                      Não Planejadas: {formatStopDuration(unplannedMinutes)}
                    </span>
                  )}
                  {plannedMinutes > 0 && (
                    <span className="text-blue-600 dark:text-blue-400">
                      Planejadas: {formatStopDuration(plannedMinutes)}
                    </span>
                  )}
                  <span className="text-slate-900 dark:text-white font-black">
                    Total: {formatStopDuration(totalMinutes)} ({stopMinutesToHHMM(totalMinutes)})
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
              Nenhuma parada registrada para este apontamento até o momento.
            </p>
          )}
        </div>
      )}
    </div>
  );
};


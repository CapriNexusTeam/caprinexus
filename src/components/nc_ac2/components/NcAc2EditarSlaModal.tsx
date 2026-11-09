// src/components/nc_ac2/components/NcAc2EditarSlaModal.tsx
// Modal de Configuração e Ajuste Administrativo de SLA (NCE Melhorias)
// Exclusivo para administradores. Preserva estritamente a data original de abertura do registro.

import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Settings,
  Sliders,
  AlertTriangle,
  ShieldCheck,
  Check,
  ArrowRight,
  Clock,
  Calendar
} from 'lucide-react';
import { NcAc2Record, NcAc2CustomSlaConfig } from '../../../types/ncAc2Types';
import {
  calculateBusinessDeadline,
  formatCustomSlaJornada,
  formatDateTimeBR,
  parseDateSafe,
  CustomSlaConfig,
  NCE_SLA_CONFIG
} from '../../../services/businessTimeService';

export interface NcAc2EditarSlaModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: NcAc2Record;
  isAdmin: boolean;
  onConfirm: (novoConfig: NcAc2CustomSlaConfig) => void;
}

export const NcAc2EditarSlaModal: React.FC<NcAc2EditarSlaModalProps> = ({
  isOpen,
  onClose,
  record,
  isAdmin,
  onConfirm
}) => {
  const [horasUteis, setHorasUteis] = useState<number>(48);
  const [diasUteis, setDiasUteis] = useState<number[]>([1, 2, 3, 4, 5]);
  const [horaInicio, setHoraInicio] = useState<string>('07:30');
  const [horaFim, setHoraFim] = useState<string>('17:30');
  const [ignoraFeriados, setIgnoraFeriados] = useState<boolean>(true);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      setIsConfirming(false);
      return;
    }
    const cur = record.slaCustomConfig;
    if (cur) {
      setHorasUteis(cur.requiredBusinessHours || 48);
      setDiasUteis(cur.workingDays && cur.workingDays.length > 0 ? cur.workingDays : [1, 2, 3, 4, 5]);
      setHoraInicio(`${String(cur.startHour ?? 7).padStart(2, '0')}:${String(cur.startMinute ?? 30).padStart(2, '0')}`);
      setHoraFim(`${String(cur.endHour ?? 17).padStart(2, '0')}:${String(cur.endMinute ?? 30).padStart(2, '0')}`);
      setIgnoraFeriados(cur.ignoreHolidays !== false);
    } else {
      setHorasUteis(48);
      setDiasUteis([1, 2, 3, 4, 5]);
      setHoraInicio('07:30');
      setHoraFim('17:30');
      setIgnoraFeriados(true);
    }
    setIsConfirming(false);
  }, [isOpen, record]);

  const configAtual: CustomSlaConfig = useMemo(() => ({
    requiredBusinessHours: horasUteis,
    workingDays: diasUteis,
    startHour: parseInt(horaInicio.split(':')[0], 10) || 7,
    startMinute: parseInt(horaInicio.split(':')[1], 10) || 30,
    endHour: parseInt(horaFim.split(':')[0], 10) || 17,
    endMinute: parseInt(horaFim.split(':')[1], 10) || 30,
    ignoreHolidays: ignoraFeriados
  }), [horasUteis, diasUteis, horaInicio, horaFim, ignoraFeriados]);

  // Cálculo da nova data limite
  const novaDataLimite = useMemo(() => {
    try {
      const startDt = record.opened_at ? parseDateSafe(record.opened_at) : new Date(record.criadoEm || Date.now());
      return calculateBusinessDeadline(startDt, horasUteis, configAtual);
    } catch {
      return null;
    }
  }, [record.opened_at, record.criadoEm, horasUteis, configAtual]);

  const jornadaDescricao = useMemo(() => {
    return formatCustomSlaJornada(configAtual);
  }, [configAtual]);

  if (!isOpen) return null;

  const handleSalvar = () => {
    if (!isAdmin) return;
    const cfg: NcAc2CustomSlaConfig = {
      requiredBusinessHours: horasUteis,
      workingDays: diasUteis,
      startHour: parseInt(horaInicio.split(':')[0], 10) || 7,
      startMinute: parseInt(horaInicio.split(':')[1], 10) || 30,
      endHour: parseInt(horaFim.split(':')[0], 10) || 17,
      endMinute: parseInt(horaFim.split(':')[1], 10) || 30,
      ignoreHolidays: ignoraFeriados
    };
    onConfirm(cfg);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-4 shadow-2xl my-auto text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Ajustar SLA do Registro
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {record.numRegistro} • Exclusivo para Administradores
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Alerta de Preservação e Rastreabilidade */}
        <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/50 text-xs text-purple-900 dark:text-purple-300 space-y-1">
          <div className="flex items-center gap-1.5 font-bold">
            <ShieldCheck className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <span>Preservação Estrita e Auditoria SGQ</span>
          </div>
          <p className="text-[11px] leading-relaxed text-purple-800/90 dark:text-purple-300/90">
            A data e o horário original de abertura (<strong>{formatDateTimeBR(record.opened_at || record.criadoEm)}</strong>) permanecem <strong>inalterados</strong>. A modificação recalculará apenas a meta útil e o prazo limite deste registro, gerando registro auditado no histórico da ocorrência.
          </p>
        </div>

        {/* Horas úteis necessárias */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Horas Úteis Necessárias
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[24, 48, 72, 120].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorasUteis(h)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  horasUteis === h
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {h}h {h === 48 ? '(Padrão)' : ''}
              </button>
            ))}
            <div className="flex items-center gap-1.5 ml-1">
              <input
                type="number"
                min={1}
                max={720}
                value={horasUteis}
                onChange={(e) => setHorasUteis(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-16 px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-bold font-mono outline-none focus:ring-2 focus:ring-purple-500"
              />
              <span className="text-xs text-slate-500">horas úteis</span>
            </div>
          </div>
        </div>

        {/* Dias da semana */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            Dias Úteis da Jornada
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 1, label: 'Seg' },
              { id: 2, label: 'Ter' },
              { id: 3, label: 'Qua' },
              { id: 4, label: 'Qui' },
              { id: 5, label: 'Sex' },
              { id: 6, label: 'Sáb' },
              { id: 0, label: 'Dom' },
            ].map((d) => {
              const isChecked = diasUteis.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDiasUteis(prev => 
                      isChecked 
                        ? (prev.length > 1 ? prev.filter(x => x !== d.id) : prev) 
                        : [...prev, d.id]
                    );
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    isChecked
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horários e Feriados */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Início do Expediente
            </label>
            <input
              type="time"
              value={horaInicio}
              onChange={(e) => setHoraInicio(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Fim do Expediente
            </label>
            <input
              type="time"
              value={horaFim}
              onChange={(e) => setHoraFim(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono outline-none"
            />
          </div>
          <div className="flex items-center pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={ignoraFeriados}
                onChange={(e) => setIgnoraFeriados(e.target.checked)}
                className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
              />
              <span>Pausar em Feriados</span>
            </label>
          </div>
        </div>

        {/* Prévia do Novo Prazo */}
        {novaDataLimite && (
          <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Jornada Configurada:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">{jornadaDescricao}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-500" />
                Novo Prazo Limite Calculado:
              </span>
              <span className="font-bold text-purple-700 dark:text-purple-400">
                {formatDateTimeBR(novaDataLimite)}
              </span>
            </div>
          </div>
        )}

        {/* Etapa de Confirmação Final */}
        {isConfirming ? (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 space-y-2 text-xs animate-fadeIn">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Confirmar alteração do SLA deste registro?</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              O novo prazo limite será <strong>{novaDataLimite ? formatDateTimeBR(novaDataLimite) : ''}</strong> ({horasUteis}h úteis). Esta ação será registrada no histórico com seu usuário.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsConfirming(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleSalvar}
                className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Sim, Confirmar e Aplicar</span>
              </button>
            </div>
          </div>
        ) : (
          /* Botões de Ação */
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setHorasUteis(48);
                setDiasUteis([1, 2, 3, 4, 5]);
                setHoraInicio('07:30');
                setHoraFim('17:30');
                setIgnoraFeriados(true);
              }}
              className="text-xs text-slate-500 hover:text-purple-600 dark:hover:text-purple-400 underline font-semibold cursor-pointer"
            >
              Restaurar Padrão Oficial (48h)
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => setIsConfirming(true)}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition shadow-md shadow-purple-600/20 cursor-pointer flex items-center gap-1.5"
              >
                <span>Salvar Configuração</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


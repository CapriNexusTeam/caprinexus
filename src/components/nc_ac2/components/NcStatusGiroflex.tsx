import React, { useEffect, useState } from 'react';
import { NcAc2Record } from '../../../types/ncAc2Types';
import { calculateRecordSla, SlaCalculationResult } from '../../../services/businessTimeService';
import {
  isNcAc2RecordOverdue,
  isNcAc2TestRecord,
  loadStoredNcAc2Records,
  saveStoredNcAc2Records,
  isRecordInEficaciaStage,
  getEficaciaDeadlineInfo,
  getNcEficaciaAlerts,
  NcAc2EficaciaAlertItem
} from '../../../services/ncAc2Data';
import { fetchCollectionFromTurso } from '../../../services/tursoService';

export type NcGiroflexColor = 'emerald' | 'amber' | 'orange' | 'red' | 'closed' | 'cancelled';

export interface NcSlaEvaluation {
  color: NcGiroflexColor;
  isClosed: boolean;
  isCancelled: boolean;
  isOverdue: boolean;
  isNearDue: boolean;
  isInProgress: boolean;
  slaHint: string;
  sla: SlaCalculationResult;
}

export interface NcPendencySummary {
  total: number;
  vencidas: number;
  proximas: number;
  emAndamento: number;
  abertas: number;
  worstColor: NcGiroflexColor | null;
  eficaciaAlerts: NcAc2EficaciaAlertItem[];
}

function normalizeStr(val?: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function evaluateNcSlaGiroflexState(record: NcAc2Record): NcSlaEvaluation {
  const st = normalizeStr(record.status);
  const wf = normalizeStr(record.workflowStage);
  const sg = normalizeStr(record.statusGeral);

  const isClosed =
    st === 'ENCERRADA' ||
    st === 'ENCERRADO' ||
    st === 'CONCLUIDA' ||
    st === 'CONCLUIDO' ||
    wf === 'ENCERRADA' ||
    wf === 'ENCERRADO' ||
    sg === 'CONCLUIDO';
  const isCancelled = st === 'CANCELADA' || st === 'CANCELADO';

  const sla = calculateRecordSla(record);

  if (isClosed) {
    return {
      color: 'closed',
      isClosed: true,
      isCancelled: false,
      isOverdue: false,
      isNearDue: false,
      isInProgress: false,
      slaHint: sla.slaStatus === 'CONCLUIDO_NO_PRAZO' ? 'Concluída no prazo' : `Concluída (${sla.formattedDelay})`,
      sla
    };
  }

  if (isCancelled) {
    return {
      color: 'cancelled',
      isClosed: false,
      isCancelled: true,
      isOverdue: false,
      isNearDue: false,
      isInProgress: false,
      slaHint: 'Cancelada',
      sla
    };
  }

  if (isRecordInEficaciaStage(record)) {
    const ef = getEficaciaDeadlineInfo(record);
    const supSuffix = ef.alertaSupervisao ? ' • Alerta de Supervisão' : '';
    if (ef.isVencido) {
      return {
        color: 'red',
        isClosed: false,
        isCancelled: false,
        isOverdue: true,
        isNearDue: false,
        isInProgress: true,
        slaHint: `Verificação de eficácia vencida há ${Math.abs(ef.diasRestantes)} dia(s)${supSuffix}`,
        sla
      };
    }
    if (ef.isProximo) {
      return {
        color: 'orange',
        isClosed: false,
        isCancelled: false,
        isOverdue: false,
        isNearDue: true,
        isInProgress: true,
        slaHint: `Eficácia próxima do vencimento (${ef.diasRestantes} dia(s) restante(s))${supSuffix}`,
        sla
      };
    }
    return {
      color: 'amber',
      isClosed: false,
      isCancelled: false,
      isOverdue: false,
      isNearDue: false,
      isInProgress: true,
      slaHint: `Verificação de eficácia: ${ef.diasRestantes} dia(s) restante(s)${supSuffix}`,
      sla
    };
  }

  const isOverdue = isNcAc2RecordOverdue(record);
  const isNearDue =
    !isOverdue &&
    (sla.slaStatus === 'PROXIMO_DO_VENCIMENTO' || sla.slaColor === 'laranja' || sla.slaColor === 'vermelho');
  const isInProgress =
    st !== 'ABERTA' &&
    st !== 'ABERTO' &&
    wf !== 'ABERTO' &&
    wf !== 'ABERTA';

  if (isOverdue) {
    return {
      color: 'red',
      isClosed: false,
      isCancelled: false,
      isOverdue: true,
      isNearDue: false,
      isInProgress,
      slaHint: sla.isAtrasado ? `SLA: ${sla.formattedDelay}` : 'Prazo da etapa ou plano de ação vencido',
      sla
    };
  }

  if (isNearDue) {
    return {
      color: 'orange',
      isClosed: false,
      isCancelled: false,
      isOverdue: false,
      isNearDue: true,
      isInProgress,
      slaHint: `Próximo do vencimento (${sla.formattedRemaining})`,
      sla
    };
  }

  if (isInProgress) {
    return {
      color: 'amber',
      isClosed: false,
      isCancelled: false,
      isOverdue: false,
      isNearDue: false,
      isInProgress: true,
      slaHint: `Em andamento (${sla.formattedRemaining})`,
      sla
    };
  }

  return {
    color: 'emerald',
    isClosed: false,
    isCancelled: false,
    isOverdue: false,
    isNearDue: false,
    isInProgress: false,
    slaHint: `Aberta dentro do SLA (${sla.formattedRemaining})`,
    sla
  };
}

export function summarizeNcPendencies(records: NcAc2Record[]): NcPendencySummary {
  let vencidas = 0;
  let proximas = 0;
  let emAndamento = 0;
  let abertas = 0;
  let worstRank = 0;
  const eficaciaAlerts = getNcEficaciaAlerts(records);

  for (const rec of records) {
    if (isNcAc2TestRecord(rec)) continue;
    const ev = evaluateNcSlaGiroflexState(rec);
    if (ev.isClosed || ev.isCancelled) continue;

    if (ev.color === 'red') {
      vencidas += 1;
      worstRank = Math.max(worstRank, 4);
    } else if (ev.color === 'orange') {
      proximas += 1;
      worstRank = Math.max(worstRank, 3);
    } else if (ev.color === 'amber') {
      emAndamento += 1;
      worstRank = Math.max(worstRank, 2);
    } else {
      abertas += 1;
      worstRank = Math.max(worstRank, 1);
    }
  }

  const worstColor: NcGiroflexColor | null =
    worstRank === 4 ? 'red' :
    worstRank === 3 ? 'orange' :
    worstRank === 2 ? 'amber' :
    worstRank === 1 ? 'emerald' :
    null;

  return {
    total: vencidas + proximas + emAndamento + abertas,
    vencidas,
    proximas,
    emAndamento,
    abertas,
    worstColor,
    eficaciaAlerts
  };
}

export function useNcPendencySummary(enabled: boolean = true): NcPendencySummary {
  const [summary, setSummary] = useState<NcPendencySummary>(() =>
    enabled
      ? summarizeNcPendencies(loadStoredNcAc2Records())
      : { total: 0, vencidas: 0, proximas: 0, emAndamento: 0, abertas: 0, worstColor: null, eficaciaAlerts: [] }
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const refresh = () => {
      if (!active) return;
      setSummary(summarizeNcPendencies(loadStoredNcAc2Records()));
    };
    refresh();

    if (loadStoredNcAc2Records().length === 0) {
      fetchCollectionFromTurso<NcAc2Record>('nc_ac2_records')
        .then(remote => {
          if (active && Array.isArray(remote) && remote.length > 0) {
            saveStoredNcAc2Records(remote);
            setSummary(summarizeNcPendencies(remote));
          }
        })
        .catch(() => {});
    }

    window.addEventListener('nc_ac2_records_updated', refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('capri_manual_sync', refresh);
    return () => {
      active = false;
      window.removeEventListener('nc_ac2_records_updated', refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('capri_manual_sync', refresh);
    };
  }, [enabled]);

  return summary;
}

export interface NcStatusGiroflexProps {
  record?: NcAc2Record;
  forceColor?: NcGiroflexColor;
  compact?: boolean;
  beaconOnly?: boolean;
  labelOverride?: string;
  className?: string;
}

export const NcStatusGiroflex: React.FC<NcStatusGiroflexProps> = ({
  record,
  forceColor,
  compact = false,
  beaconOnly = false,
  labelOverride,
  className = ''
}) => {
  const ev = record ? evaluateNcSlaGiroflexState(record) : null;
  const color: NcGiroflexColor = forceColor || ev?.color || 'emerald';

  // Registros encerrados ou cancelados não exibem giroflex girando
  if (beaconOnly && (color === 'closed' || color === 'cancelled')) {
    return null;
  }

  let coreClass = 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.75)]';
  let beamClass = 'bg-[conic-gradient(from_0deg,transparent_0deg,rgba(16,185,129,0.95)_85deg,transparent_180deg)] animate-spin [animation-duration:2.6s]';
  let auraClass = '';
  let badgeClass = 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

  if (color === 'amber') {
    coreClass = 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.85)]';
    beamClass = 'bg-[conic-gradient(from_0deg,transparent_0deg,rgba(251,191,36,0.95)_90deg,transparent_180deg)] animate-spin [animation-duration:1.8s]';
    auraClass = '';
    badgeClass = 'border-amber-400/50 bg-amber-500/15 text-amber-800 dark:text-amber-200';
  } else if (color === 'orange') {
    coreClass = 'bg-orange-500 shadow-[0_0_14px_rgba(249,115,22,0.95)]';
    beamClass = 'bg-[conic-gradient(from_0deg,transparent_0deg,rgba(249,115,22,1)_100deg,transparent_190deg)] animate-spin [animation-duration:1.2s]';
    auraClass = 'animate-pulse bg-orange-400/60';
    badgeClass = 'border-orange-500/60 bg-orange-500/20 text-orange-800 dark:text-orange-200 font-semibold';
  } else if (color === 'red') {
    coreClass = 'bg-red-600 shadow-[0_0_16px_rgba(239,68,68,1)]';
    beamClass = 'bg-[conic-gradient(from_0deg,transparent_0deg,rgba(239,68,68,1)_110deg,transparent_200deg)] animate-spin [animation-duration:0.7s]';
    auraClass = 'animate-ping bg-red-500/75';
    badgeClass = 'border-red-500/70 bg-red-500/20 text-red-800 dark:text-red-200 font-bold';
  } else if (color === 'closed') {
    coreClass = 'bg-emerald-500';
    beamClass = '';
    auraClass = '';
    badgeClass = 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
  } else if (color === 'cancelled') {
    coreClass = 'bg-slate-400';
    beamClass = '';
    auraClass = '';
    badgeClass = 'border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-400';
  }

  const beacon = (
    <span
      className={`relative flex ${beaconOnly ? 'h-4 w-4' : 'h-3.5 w-3.5'} shrink-0 items-center justify-center`}
      aria-hidden="true"
      title={labelOverride || ev?.slaHint}
    >
      {auraClass && (
        <span className={`absolute inline-flex h-full w-full rounded-full ${auraClass}`} />
      )}
      {beamClass && (
        <span className={`absolute inset-0 rounded-full ${beamClass}`} />
      )}
      <span className={`relative inline-flex rounded-full ${beaconOnly ? 'h-2.5 w-2.5' : 'h-2 w-2'} ${coreClass}`} />
    </span>
  );

  if (beaconOnly || compact) {
    return (
      <span
        className={`inline-flex items-center justify-center ${className}`}
        title={labelOverride || ev?.slaHint}
      >
        {beacon}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[10px] border whitespace-nowrap ${badgeClass} ${className}`}
      title={ev?.slaHint}
    >
      {beacon}
      <span>{labelOverride || ev?.slaHint || 'Dentro do SLA'}</span>
    </span>
  );
};

import React, { useEffect, useState } from 'react';
import { OrdemServico } from '../ordensServico/types';
import { manutencaoService } from '../../services/manutencaoService';

export type OsGiroflexColor = 'emerald' | 'amber' | 'orange' | 'red' | 'closed' | 'cancelled';

export interface OsSlaEvaluation {
  color: OsGiroflexColor;
  isClosed: boolean;
  isCancelled: boolean;
  isExecution: boolean;
  isOverdue: boolean;
  isNearDue: boolean;
  isOpenPending: boolean;
  remainingMs: number | null;
  slaHint: string;
}

export interface OsPendencySummary {
  total: number;
  vencidas: number;
  proximas: number;
  emExecucao: number;
  abertas: number;
  worstColor: OsGiroflexColor | null;
}

function normalizeStr(val?: string): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function parseDateSafe(raw?: string): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // YYYY-MM-DD (treat as end of day for deadline or start of day for opening)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T12:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) {
    const d = new Date(`${brMatch[3]}-${brMatch[2]}-${brMatch[1]}T12:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getDefaultSlaHours(prioridade?: string, maquinaParada?: boolean): number {
  const prio = normalizeStr(prioridade);
  if (maquinaParada || prio === 'CRITICA' || prio === 'URGENTE') return 4;
  if (prio === 'ALTA') return 24;
  if (prio === 'BAIXA') return 72;
  return 48; // Média / padrão
}

export function evaluateOsSlaState(input: {
  status?: string;
  prioridade?: string;
  maquinaParada?: boolean;
  dataAbertura?: string;
  criadoEm?: string;
  dataLimite?: string;
  prazo?: string;
  dataPrevista?: string;
}): OsSlaEvaluation {
  const st = normalizeStr(input.status);
  const isClosed = st === 'CONCLUIDA' || st === 'CONCLUIDO' || st === 'ENCERRADA' || st === 'ENCERRADO';
  const isCancelled = st === 'CANCELADA' || st === 'CANCELADO';
  const isExecution =
    st === 'EM_EXECUCAO' ||
    st === 'EM EXECUCAO' ||
    st === 'EM ANDAMENTO' ||
    st === 'ATRIBUIDA' ||
    st === 'AGUARDANDO_MATERIAL' ||
    st === 'AGUARDANDO PECA' ||
    st === 'AGUARDANDO PECAS';

  if (isClosed) {
    return {
      color: 'closed',
      isClosed: true,
      isCancelled: false,
      isExecution: false,
      isOverdue: false,
      isNearDue: false,
      isOpenPending: false,
      remainingMs: null,
      slaHint: 'Concluída'
    };
  }

  if (isCancelled) {
    return {
      color: 'cancelled',
      isClosed: false,
      isCancelled: true,
      isExecution: false,
      isOverdue: false,
      isNearDue: false,
      isOpenPending: false,
      remainingMs: null,
      slaHint: 'Cancelada'
    };
  }

  const nowMs = Date.now();
  const openedDate = parseDateSafe(input.criadoEm) || parseDateSafe(input.dataAbertura) || new Date(nowMs);
  const openedMs = openedDate.getTime();
  const explicitDue = parseDateSafe(input.dataLimite || input.prazo || input.dataPrevista);
  const defaultSlaHours = getDefaultSlaHours(input.prioridade, input.maquinaParada);
  const dueMs = explicitDue
    ? explicitDue.getTime()
    : openedMs + defaultSlaHours * 3600 * 1000;

  const totalWindowMs = Math.max(dueMs - openedMs, 1);
  const remainingMs = dueMs - nowMs;
  const elapsedRatio = (nowMs - openedMs) / totalWindowMs;

  if (remainingMs <= 0) {
    return {
      color: 'red',
      isClosed: false,
      isCancelled: false,
      isExecution,
      isOverdue: true,
      isNearDue: false,
      isOpenPending: !isExecution,
      remainingMs,
      slaHint: 'Prazo vencido'
    };
  }

  if (remainingMs <= 24 * 3600 * 1000 || elapsedRatio >= 0.75) {
    return {
      color: 'orange',
      isClosed: false,
      isCancelled: false,
      isExecution,
      isOverdue: false,
      isNearDue: true,
      isOpenPending: !isExecution,
      remainingMs,
      slaHint: 'Próxima do vencimento'
    };
  }

  if (isExecution) {
    return {
      color: 'amber',
      isClosed: false,
      isCancelled: false,
      isExecution: true,
      isOverdue: false,
      isNearDue: false,
      isOpenPending: false,
      remainingMs,
      slaHint: 'Em andamento no prazo'
    };
  }

  return {
    color: 'emerald',
    isClosed: false,
    isCancelled: false,
    isExecution: false,
    isOverdue: false,
    isNearDue: false,
    isOpenPending: true,
    remainingMs,
    slaHint: 'Em aberto no prazo'
  };
}

export function summarizeOsPendencies(orders: OrdemServico[]): OsPendencySummary {
  let vencidas = 0;
  let proximas = 0;
  let emExecucao = 0;
  let abertas = 0;

  for (const o of orders || []) {
    const ev = evaluateOsSlaState({
      status: o.status,
      prioridade: o.prioridade,
      maquinaParada: Boolean(o.maquinaParada || (o.tempoParadaHoras && o.tempoParadaHoras > 0)),
      dataAbertura: o.dataAbertura,
      criadoEm: o.criadoEm,
      dataLimite: (o as any).dataLimite,
      prazo: (o as any).prazo,
      dataPrevista: (o as any).dataPrevista
    });
    if (ev.isClosed || ev.isCancelled) continue;
    if (ev.color === 'red') vencidas++;
    else if (ev.color === 'orange') proximas++;
    else if (ev.color === 'amber') emExecucao++;
    else if (ev.color === 'emerald') abertas++;
  }

  const total = vencidas + proximas + emExecucao + abertas;
  const worstColor: OsGiroflexColor | null =
    vencidas > 0 ? 'red' :
    proximas > 0 ? 'orange' :
    emExecucao > 0 ? 'amber' :
    abertas > 0 ? 'emerald' :
    null;

  return { total, vencidas, proximas, emExecucao, abertas, worstColor };
}

export function useOsPendencySummary(enabled: boolean = true): OsPendencySummary {
  const [summary, setSummary] = useState<OsPendencySummary>(() =>
    enabled ? summarizeOsPendencies(manutencaoService.getOrdens()) : { total: 0, vencidas: 0, proximas: 0, emExecucao: 0, abertas: 0, worstColor: null }
  );

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => setSummary(summarizeOsPendencies(manutencaoService.getOrdens()));
    refresh();
    void manutencaoService.init().then(refresh).catch(() => {});
    const unsub = manutencaoService.subscribe(refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      unsub();
      clearInterval(timer);
    };
  }, [enabled]);

  return summary;
}

export interface OsStatusGiroflexProps {
  status?: string;
  prioridade?: string;
  maquinaParada?: boolean;
  dataAbertura?: string;
  criadoEm?: string;
  dataLimite?: string;
  prazo?: string;
  dataPrevista?: string;
  forceColor?: OsGiroflexColor;
  compact?: boolean;
  labelOverride?: string;
  className?: string;
}

export const OsStatusGiroflex: React.FC<OsStatusGiroflexProps> = ({
  status = 'ABERTA',
  prioridade,
  maquinaParada = false,
  dataAbertura,
  criadoEm,
  dataLimite,
  prazo,
  dataPrevista,
  forceColor,
  compact = false,
  labelOverride,
  className = ''
}) => {
  const ev = evaluateOsSlaState({
    status,
    prioridade,
    maquinaParada,
    dataAbertura,
    criadoEm,
    dataLimite,
    prazo,
    dataPrevista
  });

  const color = forceColor || ev.color;
  const st = normalizeStr(status);
  const isWaitingParts = st === 'AGUARDANDO_MATERIAL' || st === 'AGUARDANDO PECA' || st === 'AGUARDANDO PECAS';

  let displayLabel = labelOverride || (
    isWaitingParts ? 'Aguardando Peça' :
    ev.isExecution && !ev.isClosed ? 'Em Execução' :
    status || 'ABERTA'
  );
  if (!labelOverride && color === 'red' && !ev.isClosed) {
    displayLabel = `${displayLabel} • Vencida`;
  } else if (!labelOverride && color === 'orange' && !ev.isClosed) {
    displayLabel = `${displayLabel} • Próx. Venc.`;
  }

  // Estilos exatos das 4 cores do Giroflex Giratório + estados estáticos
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
    beamClass = 'bg-[conic-gradient(from_0deg,transparent_0deg,rgba(239,68,68,1)_110deg,transparent_200deg)] animate-spin duration-700 [animation-duration:0.7s]';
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
    <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center" aria-hidden="true">
      {auraClass && (
        <span className={`absolute inline-flex h-full w-full rounded-full ${auraClass}`} />
      )}
      {beamClass && (
        <span className={`absolute inset-0 rounded-full ${beamClass}`} />
      )}
      <span className={`relative inline-flex rounded-full h-2 w-2 ${coreClass}`} />
    </span>
  );

  if (compact) {
    return (
      <span className={`inline-flex items-center justify-center ${className}`} title={labelOverride || ev.slaHint}>
        {beacon}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full font-bold text-[10px] border whitespace-nowrap ${badgeClass} ${className}`}
      title={ev.slaHint}
    >
      {beacon}
      <span>{displayLabel}</span>
    </span>
  );
};

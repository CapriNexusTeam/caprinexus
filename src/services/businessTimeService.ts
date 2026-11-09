/**
 * SERVIÇO CENTRAL DE HORAS ÚTEIS E CÁLCULO DE SLA
 * CAPRI_NEXUS — NCE MELHORIAS (Não Conformidades e Oportunidades de Melhoria)
 * 
 * Regras Obrigatórias Homologadas:
 * 1. SLA padrão: 48 HORAS ÚTEIS.
 * 2. Jornada diária: Segunda a Sexta, das 07:30 às 17:30 (10 horas úteis por dia).
 * 3. Sem desconto automático de intervalo de almoço (janela 07:30-17:30 = 10h diárias).
 * 4. Dias não contabilizados: Sábados, Domingos e Feriados Oficiais (o relógio fica PAUSADO).
 * 5. Reutilização do Calendário Corporativo oficial (calendarioProdutivo.ts) para feriados.
 * 6. Timezone: Horário Oficial de Brasília (America/Sao_Paulo / UTC-3).
 * 7. Abertura fora da jornada útil (noite, madrugada, fim de semana ou feriado) inicia no próximo momento útil (07:30 do próximo dia útil).
 * 8. Ao esgotar 48 horas úteis, o status vira ATRASADO e a contagem de atraso continua estritamente em HORAS ÚTEIS.
 * 9. O fechamento congela o cálculo em closed_at.
 * 10. Centralização das regras para Não Conformidade e Oportunidade de Melhoria.
 */

import { obterInfoDiaCalendario, CONFIGURACAO_CALENDARIO_PADRAO } from '../components/classificacao/calendarioProdutivo';

export interface BusinessTimeConfig {
  requiredBusinessHours: number; // 48h
  startHour: number;             // 7
  startMinute: number;           // 30 (07:30)
  endHour: number;               // 17
  endMinute: number;             // 30 (17:30)
  workingDays: number[];         // [1, 2, 3, 4, 5] (Seg a Sex)
}

export const NCE_SLA_CONFIG: BusinessTimeConfig = {
  requiredBusinessHours: 48,
  startHour: 7,
  startMinute: 30,
  endHour: 17,
  endMinute: 30,
  workingDays: [1, 2, 3, 4, 5]
};

// Minuto diário de início e fim da janela útil a partir da meia-noite
export const DAILY_START_MINUTES = 7 * 60 + 30; // 450 min (07:30)
export const DAILY_END_MINUTES = 17 * 60 + 30;   // 1050 min (17:30)
export const DAILY_WORK_MINUTES = DAILY_END_MINUTES - DAILY_START_MINUTES; // 600 min = 10h úteis

export interface SlaCalculationResult {
  openedAt: Date;
  deadline: Date;
  closedAt?: Date;
  isClosed: boolean;
  tempoUtilMinutos: number;
  tempoRestanteMinutos: number;
  atrasoMinutos: number;
  isAtrasado: boolean;
  slaStatus: 'DENTRO_DO_PRAZO' | 'PROXIMO_DO_VENCIMENTO' | 'ATRASADO' | 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO';
  situacaoFinal?: 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO';
  formatRemainingTime: string;
  formatElapsedTime: string;
  formatDelayTime: string;
  badgeVariant: 'success' | 'warning' | 'danger';
  slaColor: 'verde' | 'laranja' | 'vermelho';
  formattedRemaining: string;
  formattedDelay: string;
  formattedTotalBusinessTime: string;
  formattedBusinessTimeElapsed: string;
}

/**
 * Converte qualquer representação de data para um objeto Date seguro no fuso de Brasília.
 * Trata tanto strings ISO (ex: "2026-11-06T10:00:00Z" ou "2026-11-06 10:00") quanto "YYYY-MM-DD".
 */
export function parseDateSafe(input?: string | Date | null): Date {
  if (!input) return new Date();
  if (input instanceof Date) return new Date(input.getTime());
  
  const clean = input.trim();
  // Se for apenas YYYY-MM-DD, assume início do expediente às 07:30
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return new Date(`${clean}T07:30:00-03:00`);
  }
  
  // Se contiver data e hora sem fuso especificado (ex: "2026-11-06T10:00:00" ou "2026-11-06 10:00")
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(clean)) {
    const formatted = clean.replace(' ', 'T');
    return new Date(`${formatted}-03:00`);
  }

  const d = new Date(clean);
  return isNaN(d.getTime()) ? new Date() : d;
}

/**
 * Retorna as componentes de data e hora locais no fuso horário do Brasil (-03:00)
 */
export function getBrazilDateTimeParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  hour: number;
  minute: number;
  second: number;
  isoDateStr: string;
  minuteOfDay: number;
} {
  // Converte explicitamente para o fuso 'America/Sao_Paulo'
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  const parts = formatter.formatToParts(date);
  let year = date.getFullYear();
  let month = date.getMonth() + 1;
  let day = date.getDate();
  let hour = date.getHours();
  let minute = date.getMinutes();
  let second = date.getSeconds();

  for (const p of parts) {
    if (p.type === 'year') year = parseInt(p.value, 10);
    if (p.type === 'month') month = parseInt(p.value, 10);
    if (p.type === 'day') day = parseInt(p.value, 10);
    if (p.type === 'hour') hour = parseInt(p.value, 10);
    if (p.type === 'minute') minute = parseInt(p.value, 10);
    if (p.type === 'second') second = parseInt(p.value, 10);
  }

  // Cria data base para obter o dia da semana no fuso de Brasília
  const dateBase = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayOfWeek = dateBase.getUTCDay(); // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
  const isoDateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const minuteOfDay = hour * 60 + minute;

  return {
    year,
    month,
    day,
    dayOfWeek,
    hour,
    minute,
    second,
    isoDateStr,
    minuteOfDay
  };
}

/**
 * Cria um objeto Date seguro para um dia específico e minutos do dia no fuso de Brasília (UTC-3).
 */
export function makeDateInBrazil(year: number, month: number, day: number, minuteOfDay: number): Date {
  const h = Math.floor(minuteOfDay / 60);
  const m = minuteOfDay % 60;
  // Offset fixo do horário de Brasília: UTC-3 (soma 3 horas para UTC)
  return new Date(Date.UTC(year, month - 1, day, h + 3, m, 0, 0));
}

/**
 * Verifica se um dia ISO (YYYY-MM-DD) é dia útil produtivo (Segunda a Sexta e NÃO feriado).
 */
export function isDiaUtil(dateIso: string): boolean {
  if (!dateIso || dateIso.length < 10) return false;
  const d = new Date(`${dateIso}T12:00:00Z`);
  const dayOfWeek = d.getUTCDay();
  // Sábado (6) e Domingo (0) nunca são úteis
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;

  // Consulta o calendário corporativo oficial
  const info = obterInfoDiaCalendario(dateIso, CONFIGURACAO_CALENDARIO_PADRAO);
  return info.isProdutivo;
}

/**
 * Avança para o próximo dia no formato YYYY-MM-DD
 */
export function addDaysToIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  const ano = dt.getUTCFullYear();
  const mes = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dia = String(dt.getUTCDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Localiza o próximo dia útil produtivo a partir de uma data ISO.
 * Se includeCurrent for true e a data fornecida for dia útil, retorna ela mesma.
 */
export function getNextBusinessDayIso(dateIso: string, includeCurrent = false): string {
  let curr = dateIso;
  if (!includeCurrent) {
    curr = addDaysToIso(curr, 1);
  }
  while (!isDiaUtil(curr)) {
    curr = addDaysToIso(curr, 1);
  }
  return curr;
}

/**
 * Ajusta a data/hora de abertura para o momento de início efetivo da contagem do SLA:
 * - Se aberta em dia útil dentro do expediente (07:30 - 17:30): início imediato no horário exato.
 * - Se aberta em dia útil antes das 07:30: inicia às 07:30 daquele mesmo dia.
 * - Se aberta em dia útil após as 17:30: inicia às 07:30 do próximo dia útil.
 * - Se aberta em sábado, domingo ou feriado: inicia às 07:30 do próximo dia útil.
 */
export function getEffectiveBusinessStart(openedDate: Date): Date {
  const parts = getBrazilDateTimeParts(openedDate);
  const isWorkingDay = isDiaUtil(parts.isoDateStr);

  if (isWorkingDay) {
    if (parts.minuteOfDay < DAILY_START_MINUTES) {
      // Antes do expediente: começa às 07:30 do mesmo dia
      return makeDateInBrazil(parts.year, parts.month, parts.day, DAILY_START_MINUTES);
    }
    if (parts.minuteOfDay <= DAILY_END_MINUTES) {
      // Dentro do expediente: horário exato
      return openedDate;
    }
  }

  // Fora do expediente ou fim de semana/feriado: próximo dia útil às 07:30
  const nextIso = getNextBusinessDayIso(parts.isoDateStr, false);
  const [ny, nm, nd] = nextIso.split('-').map(Number);
  return makeDateInBrazil(ny, nm, nd, DAILY_START_MINUTES);
}

/**
 * Calcula o Deadline exato do SLA de 48 horas úteis (2880 minutos úteis)
 * a partir da data de abertura.
 */
export function calculateBusinessDeadline(
  openedAt: string | Date,
  requiredHours: number = NCE_SLA_CONFIG.requiredBusinessHours
): Date {
  const openedDate = parseDateSafe(openedAt);
  const effectiveStart = getEffectiveBusinessStart(openedDate);
  const parts = getBrazilDateTimeParts(effectiveStart);

  let minutesNeeded = Math.round(requiredHours * 60); // 2880 min
  let currentIso = parts.isoDateStr;
  let currentMinuteOfDay = parts.minuteOfDay;

  while (minutesNeeded > 0) {
    if (isDiaUtil(currentIso)) {
      const minutesAvailableToday = Math.max(0, DAILY_END_MINUTES - currentMinuteOfDay);

      if (minutesNeeded <= minutesAvailableToday) {
        // O prazo termina hoje dentro do expediente
        const finalMinuteOfDay = currentMinuteOfDay + minutesNeeded;
        const [y, m, d] = currentIso.split('-').map(Number);
        return makeDateInBrazil(y, m, d, finalMinuteOfDay);
      }

      // Consome o restante do dia útil
      minutesNeeded -= minutesAvailableToday;
    }

    // Avança para o próximo dia útil às 07:30
    currentIso = getNextBusinessDayIso(currentIso, false);
    currentMinuteOfDay = DAILY_START_MINUTES;
  }

  const [fy, fm, fd] = currentIso.split('-').map(Number);
  return makeDateInBrazil(fy, fm, fd, currentMinuteOfDay);
}

/**
 * Calcula os minutos úteis transcorridos entre duas datas dentro da janela comercial 07:30-17:30,
 * desconsiderando noites, madrugadas, finais de semana e feriados.
 */
export function calculateBusinessMinutesElapsed(
  startDateInput: string | Date,
  endDateInput: string | Date
): number {
  const start = parseDateSafe(startDateInput);
  const end = parseDateSafe(endDateInput);

  if (end.getTime() <= start.getTime()) return 0;

  const startEff = getEffectiveBusinessStart(start);
  if (end.getTime() <= startEff.getTime()) return 0;

  const pStart = getBrazilDateTimeParts(startEff);
  const pEnd = getBrazilDateTimeParts(end);

  let totalMinutes = 0;
  let currentIso = pStart.isoDateStr;

  while (currentIso <= pEnd.isoDateStr) {
    if (isDiaUtil(currentIso)) {
      const isStartDay = currentIso === pStart.isoDateStr;
      const isEndDay = currentIso === pEnd.isoDateStr;

      let dayStartMin = DAILY_START_MINUTES;
      let dayEndMin = DAILY_END_MINUTES;

      if (isStartDay) {
        dayStartMin = Math.max(DAILY_START_MINUTES, pStart.minuteOfDay);
      }
      if (isEndDay) {
        dayEndMin = Math.min(DAILY_END_MINUTES, pEnd.minuteOfDay);
      }

      if (dayEndMin > dayStartMin) {
        totalMinutes += (dayEndMin - dayStartMin);
      }
    }

    currentIso = addDaysToIso(currentIso, 1);
  }

  return totalMinutes;
}

/**
 * Formata data e hora no padrão brasileiro: DD/MM/AAAA HH:mm
 */
export function formatDateTimeBR(dateInput?: string | Date | null): string {
  if (!dateInput) return '-';
  const d = parseDateSafe(dateInput);
  const parts = getBrazilDateTimeParts(d);
  const dd = String(parts.day).padStart(2, '0');
  const mm = String(parts.month).padStart(2, '0');
  const yyyy = parts.year;
  const hh = String(parts.hour).padStart(2, '0');
  const min = String(parts.minute).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Formata minutos úteis em string amigável (ex: "32h 15min úteis")
 */
export function formatBusinessHoursAndMinutes(totalMinutes: number): string {
  const positive = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(positive / 60);
  const minutes = positive % 60;

  if (hours === 0 && minutes === 0) return '0 min';
  if (minutes === 0) return `${hours}h úteis`;
  if (hours === 0) return `${minutes}min úteis`;
  return `${hours}h ${String(minutes).padStart(2, '0')}min úteis`;
}

/**
 * Executa o cálculo completo e oficial do SLA para um registro de Não Conformidade ou
 * Oportunidade de Melhoria.
 */
export function calculateRecordSla(
  record: {
    opened_at?: string;
    dataAbertura?: string;
    criadoEm?: string;
    closed_at?: string;
    dataEncerramento?: string;
    status?: string;
    statusGeral?: string;
  },
  referenceNow: Date = new Date(),
  requiredHours: number = NCE_SLA_CONFIG.requiredBusinessHours
): SlaCalculationResult {
  // Determina a data/hora oficial de abertura
  const rawOpened = record.opened_at || record.criadoEm || record.dataAbertura || new Date().toISOString();
  const openedAt = parseDateSafe(rawOpened);

  // Calcula o deadline oficial
  const deadline = calculateBusinessDeadline(openedAt, requiredHours);

  // Verifica se o registro já está fechado/concluído
  const isClosed = Boolean(
    record.closed_at || 
    record.dataEncerramento || 
    record.status === 'ENCERRADA' || 
    record.statusGeral === 'Concluído'
  );

  let closedAt: Date | undefined = undefined;
  if (isClosed) {
    const rawClosed = record.closed_at || record.dataEncerramento || record.criadoEm || new Date().toISOString();
    closedAt = parseDateSafe(rawClosed);
  }

  // Ponto de corte para contagem do tempo: data de encerramento se fechado, ou 'referenceNow' se aberto
  const calculationEndpoint = isClosed && closedAt ? closedAt : referenceNow;

  // Minutos úteis decorridos desde a abertura até o ponto de corte
  const tempoUtilMinutos = calculateBusinessMinutesElapsed(openedAt, calculationEndpoint);
  const totalLimitMinutes = Math.round(requiredHours * 60); // 2880 min

  const isAtrasado = tempoUtilMinutos > totalLimitMinutes;
  const atrasoMinutos = isAtrasado ? tempoUtilMinutos - totalLimitMinutes : 0;
  const tempoRestanteMinutos = isAtrasado ? 0 : totalLimitMinutes - tempoUtilMinutos;

  // Determinação do status do SLA
  let slaStatus: 'DENTRO_DO_PRAZO' | 'PROXIMO_DO_VENCIMENTO' | 'ATRASADO' | 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO';
  let badgeVariant: 'success' | 'warning' | 'danger';
  let slaColor: 'verde' | 'laranja' | 'vermelho';

  if (isAtrasado) {
    slaStatus = 'ATRASADO';
    badgeVariant = 'danger';
    slaColor = 'vermelho';
  } else if (tempoRestanteMinutos <= 12 * 60) { // <= 12h úteis restantes: vermelho
    slaStatus = 'PROXIMO_DO_VENCIMENTO';
    badgeVariant = 'danger';
    slaColor = 'vermelho';
  } else if (tempoRestanteMinutos <= 24 * 60) { // > 12h e <= 24h úteis: laranja
    slaStatus = 'PROXIMO_DO_VENCIMENTO';
    badgeVariant = 'warning';
    slaColor = 'laranja';
  } else { // > 24h úteis: verde
    slaStatus = 'DENTRO_DO_PRAZO';
    badgeVariant = 'success';
    slaColor = 'verde';
  }

  let situacaoFinal: 'CONCLUIDO_NO_PRAZO' | 'CONCLUIDO_COM_ATRASO' | undefined = undefined;
  if (isClosed) {
    situacaoFinal = isAtrasado ? 'CONCLUIDO_COM_ATRASO' : 'CONCLUIDO_NO_PRAZO';
    slaStatus = situacaoFinal;
    badgeVariant = isAtrasado ? 'danger' : 'success';
    slaColor = isAtrasado ? 'vermelho' : 'verde';
  }

  // Strings formatadas
  const formatRemainingTime = isAtrasado
    ? 'Prazo esgotado'
    : `${formatBusinessHoursAndMinutes(tempoRestanteMinutos)} restantes`;

  const formatElapsedTime = `${formatBusinessHoursAndMinutes(tempoUtilMinutos)} / ${requiredHours}h úteis`;

  const formatDelayTime = isAtrasado
    ? `+${formatBusinessHoursAndMinutes(atrasoMinutos)} de atraso`
    : 'Sem atraso';

  return {
    openedAt,
    deadline,
    closedAt,
    isClosed,
    tempoUtilMinutos,
    tempoRestanteMinutos,
    atrasoMinutos,
    isAtrasado,
    slaStatus,
    situacaoFinal,
    formatRemainingTime,
    formatElapsedTime,
    formatDelayTime,
    badgeVariant,
    slaColor,
    formattedRemaining: formatRemainingTime,
    formattedDelay: formatDelayTime,
    formattedTotalBusinessTime: formatBusinessHoursAndMinutes(tempoUtilMinutos),
    formattedBusinessTimeElapsed: formatBusinessHoursAndMinutes(tempoUtilMinutos)
  };
}

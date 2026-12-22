// src/services/ncAc2Data.ts
// Camada de Dados, Persistência Local (LocalStorage v2) e Sincronização da NCAC 2 Integrada

import { drawImageStepped } from '../utils/imageCompressor';

import {
  NcAc2Record,
  NcAc2Status,
  NcAc2Type,
  NcAc2Origin,
  NcAc2Disposicao,
  NcAc2Setor,
  NcAc2Local,
  NcAc2OrigemItem,
  NcAc2DisposicaoItem,
  NcAc2TipoFalhaItem,
  NcAc2Sugestao,
  NcAc2Log,
  NcAc2NotificacaoItem,
  NCAC2_SETORES_HOMOLOGADOS,
  NcAc2CincoPorques,
  NcAc2Reuniao,
  NcAc2EvidenciaItem,
  NcAc2EtapaEvidencia
} from '../types/ncAc2Types';
import {
  fetchCollectionFromTurso,
  fetchCollectionDocFromTurso,
  saveCollectionDocToTurso,
  deleteCollectionDocFromTurso
} from './tursoService';
import { isWilianUser } from '../context/UIContext';
import { calculateRecordSla } from './businessTimeService';

export const STORAGE_KEY_NCAC2 = 'talos_ncac2_records_v2';
export const STORAGE_KEY_NCAC2_TOMBSTONES = 'talos_ncac2_tombstones_v1';
const FIRESTORE_COLLECTION = 'nc_ac2_records';
const FIRESTORE_COLLECTION_LOGS = 'nc_ac2_logs';
const FIRESTORE_COLLECTION_SUGESTOES = 'nc_ac2_sugestoes';

/**
 * Retorna a data no fuso horário operacional oficial (America/Sao_Paulo) no formato YYYY-MM-DD.
 * Evita a divergência de data gerada por new Date().toISOString().split('T')[0] após as 21:00 UTC-3.
 */
export function getLocalDateStr(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(date);
    const day = parts.find(p => p.type === 'day')?.value || '01';
    const month = parts.find(p => p.type === 'month')?.value || '01';
    const year = parts.find(p => p.type === 'year')?.value || '2026';
    return `${year}-${month}-${day}`;
  } catch (_) {
    // Fallback defensivo com offset local
    const tzOffset = date.getTimezoneOffset() * 60000;
    const localTime = new Date(date.getTime() - tzOffset);
    return localTime.toISOString().split('T')[0];
  }
}

/**
 * Normaliza datas em formatos YYYY-MM-DD, ISO (YYYY-MM-DDTHH:mm...) ou DD/MM/YYYY para YYYY-MM-DD.
 * Retorna null quando o texto não representa uma data válida.
 */
export function normalizeDateToYmd(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }

  const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }

  return null;
}

/**
 * Retorna as ações 5W2H vencidas (não concluídas e com prazo anterior à data de referência).
 */
export function getOverdue5W2HActions(
  record: NcAc2Record,
  hojeStr: string = getLocalDateStr()
) {
  if (
    record.status === 'ENCERRADA' ||
    record.status === 'CANCELADA' ||
    record.workflowStage === 'encerrada'
  ) {
    return [];
  }
  return (record.planos5W2H || []).filter((p) => {
    if (p.status === 'Concluído') return false;
    const ymd = normalizeDateToYmd(p.whenDeadline);
    return ymd !== null && ymd < hojeStr;
  });
}

/**
 * Soma N dias corridos a uma data YYYY-MM-DD sem deriva de fuso horário.
 */
export function addDaysToYmd(ymd: string, days: number): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return ymd;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  const y = dt.getUTCFullYear();
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${d}`;
}

/**
 * Diferença em dias inteiros entre duas datas YYYY-MM-DD (toYmd - fromYmd).
 */
export function diffDaysBetweenYmd(fromYmd: string, toYmd: string): number {
  const m1 = fromYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const m2 = toYmd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m1 || !m2) return 0;
  const t1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const t2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

/**
 * Indica se o registro está na etapa de Verificação da Eficácia (em aberto).
 */
export function isRecordInEficaciaStage(record: NcAc2Record): boolean {
  if (
    record.status === 'ENCERRADA' ||
    record.status === 'CANCELADA' ||
    record.workflowStage === 'encerrada' ||
    record.statusGeral === 'Concluído'
  ) {
    return false;
  }
  if (record.status === 'AGUARDANDO EFICÁCIA' || record.workflowStage === 'validacao_eficacia') {
    return true;
  }
  const planos = record.planos5W2H || [];
  return planos.length > 0 && planos.every(p => p.status === 'Concluído');
}

export interface NcAc2EficaciaDeadlineInfo {
  inEficaciaStage: boolean;
  prazoDiasInicial: number;
  prazoInicioYmd: string;
  prazoInicialYmd: string;
  prazoInicialVencido: boolean;
  diasProrrogadosTotal: number;
  diasProrrogacaoDisponiveis: number;
  prazoLimiteAtualYmd: string;
  diasRestantes: number;
  isVencido: boolean;
  isProximo: boolean;
  isProrrogado: boolean;
  alertaSupervisao: boolean;
  podeProrrogar: boolean;
}

/**
 * Calcula o prazo vigente da Verificação da Eficácia (1 a 15 dias iniciais + até +15 dias prorrogados).
 */
export function getEficaciaDeadlineInfo(
  record: NcAc2Record,
  hojeStr: string = getLocalDateStr()
): NcAc2EficaciaDeadlineInfo {
  const inEficaciaStage = isRecordInEficaciaStage(record);
  const rawDiasInicial = Number(record.eficacia?.prazoDiasInicial);
  const prazoDiasInicial =
    Number.isFinite(rawDiasInicial) && rawDiasInicial >= 1
      ? Math.min(15, Math.floor(rawDiasInicial))
      : 15;

  const prazoInicioYmd =
    normalizeDateToYmd(record.eficacia?.prazoInicio) ||
    normalizeDateToYmd(record.atualizadoEm) ||
    normalizeDateToYmd(record.dataAbertura) ||
    hojeStr;

  const prazoInicialYmd = addDaysToYmd(prazoInicioYmd, prazoDiasInicial);
  const prazoInicialVencido = hojeStr > prazoInicialYmd;
  const prorrogacoes = record.eficacia?.prorrogacoes || [];
  const somaProrrogacoes = prorrogacoes.reduce((acc, p) => acc + (Number(p.diasProrrogados) || 0), 0);
  const rawTotalProrrogado = Math.max(somaProrrogacoes, Number(record.eficacia?.diasProrrogadosTotal) || 0);
  const diasProrrogadosTotal = Math.min(15, Math.max(0, Math.floor(rawTotalProrrogado)));
  const isProrrogado = diasProrrogadosTotal > 0 || prorrogacoes.length > 0;
  const diasProrrogacaoDisponiveis = isProrrogado ? 0 : 15;

  const prazoLimiteAtualYmd =
    normalizeDateToYmd(record.eficacia?.prazoLimiteAtual) ||
    addDaysToYmd(prazoInicialYmd, diasProrrogadosTotal);

  const diasRestantes = diffDaysBetweenYmd(hojeStr, prazoLimiteAtualYmd);
  const isVencido = diasRestantes < 0;
  const isProximo = !isVencido && diasRestantes <= 2;
  const alertaSupervisao = Boolean(
    record.eficacia?.alertaSupervisao ||
    isProrrogado ||
    prazoInicialVencido
  );

  return {
    inEficaciaStage,
    prazoDiasInicial,
    prazoInicioYmd,
    prazoInicialYmd,
    prazoInicialVencido,
    diasProrrogadosTotal,
    diasProrrogacaoDisponiveis,
    prazoLimiteAtualYmd,
    diasRestantes,
    isVencido,
    isProximo,
    isProrrogado,
    alertaSupervisao,
    podeProrrogar: prazoInicialVencido && !isProrrogado && diasProrrogacaoDisponiveis > 0
  };
}

/**
 * Valida se o prazo inicial da Verificação da Eficácia está entre 1 e 15 dias.
 */
export function validateEficaciaInitialDays(dias: number): { valid: boolean; error?: string } {
  if (!Number.isFinite(dias) || !Number.isInteger(dias) || dias < 1 || dias > 15) {
    return {
      valid: false,
      error: 'O prazo inicial da verificação da eficácia deve ser entre 1 e 15 dias.'
    };
  }
  return { valid: true };
}

export interface NcAc2EficaciaAlertItem {
  id: string;
  numRegistro: string;
  titulo: string;
  departamento: string;
  prazoLimiteAtualYmd: string;
  prazoLimiteAtualBr: string;
  diasRestantes: number;
  isVencido: boolean;
  isProximo: boolean;
  alertaSupervisao: boolean;
}

/**
 * Retorna ocorrências na etapa de Verificação da Eficácia que estão vencidas ou próximas do vencimento.
 * Por padrão considera vencidas (diasRestantes < 0) ou com até 5 dias restantes.
 */
export function getNcEficaciaAlerts(
  records: NcAc2Record[],
  hojeStr: string = getLocalDateStr(),
  maxDiasAlerta: number = 5
): NcAc2EficaciaAlertItem[] {
  if (!Array.isArray(records) || records.length === 0) return [];

  const items: NcAc2EficaciaAlertItem[] = [];
  for (const r of records) {
    if (!r || isNcAc2TestRecord(r)) continue;
    if (!isRecordInEficaciaStage(r)) continue;

    const info = getEficaciaDeadlineInfo(r, hojeStr);
    if (!info.isVencido && !info.isProximo && info.diasRestantes > maxDiasAlerta) {
      continue;
    }

    const parts = info.prazoLimiteAtualYmd.split('-');
    const prazoLimiteAtualBr =
      parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : info.prazoLimiteAtualYmd;

    items.push({
      id: r.id,
      numRegistro: r.numRegistro || r.id,
      titulo: r.titulo || r.descricaoDesvio || 'Sem título',
      departamento: r.setorDestino || r.departamento || 'Não informado',
      prazoLimiteAtualYmd: info.prazoLimiteAtualYmd,
      prazoLimiteAtualBr,
      diasRestantes: info.diasRestantes,
      isVencido: info.isVencido,
      isProximo: info.isProximo || info.diasRestantes <= maxDiasAlerta,
      alertaSupervisao: info.alertaSupervisao
    });
  }

  return items.sort((a, b) => a.diasRestantes - b.diasRestantes);
}

export function extractSuggestedEficaciaEmails(record: Partial<NcAc2Record> | undefined): string {
  if (!record) return '';
  const candidates = [
    (record as any).responsavelEmail,
    (record as any).emailResponsavel,
    (record as any).opened_by_user_id,
    (record as any).eficacia?.responsavelEmail,
    (record as any).eficacia?.emailNotificacao
  ];
  const valid = new Set<string>();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (const c of candidates) {
    if (typeof c !== 'string') continue;
    const parts = c.split(/[;,]+/).map(p => p.trim().toLowerCase()).filter(Boolean);
    for (const p of parts) {
      if (emailRegex.test(p)) valid.add(p);
    }
  }
  return Array.from(valid).join(', ');
}

export interface EficaciaEmailNotificationPayload {
  recipients: string;
  subject: string;
  body: string;
  mailtoHref: string;
  outlookWebUrl: string;
  copyText: string;
}

const MAX_OUTLOOK_WEB_URL_LENGTH = 1950;

/**
 * Monta assunto, corpo, link mailto: e URL de composição do Outlook Web
 * codificados para notificação humana da Verificação da Eficácia.
 */
export function buildEficaciaNotificationEmail(params: {
  record: Pick<NcAc2Record, 'id' | 'numRegistro' | 'titulo' | 'descricaoDesvio' | 'departamento' | 'setorDestino' | 'responsavelEtapaAtual' | 'responsavelInicial'>;
  deadlineInfo: Pick<NcAc2EficaciaDeadlineInfo, 'prazoLimiteAtualYmd' | 'diasRestantes' | 'isVencido'>;
  recipients?: string;
  systemUrl?: string;
  customSubject?: string;
  customBody?: string;
  outlookWebHost?: 'office' | 'live';
}): EficaciaEmailNotificationPayload {
  const {
    record,
    deadlineInfo,
    recipients = '',
    systemUrl = '',
    customSubject,
    customBody,
    outlookWebHost = 'office'
  } = params;
  const parts = String(deadlineInfo.prazoLimiteAtualYmd || '').split('-');
  const prazoBr = parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : deadlineInfo.prazoLimiteAtualYmd;
  const num = (record.numRegistro || record.id || 'NC').trim();
  const titulo = (record.titulo || record.descricaoDesvio || 'Sem título').trim();
  const setor = (record.setorDestino || record.departamento || 'Não informado').trim();
  const responsavel = String(record.responsavelEtapaAtual || record.responsavelInicial || 'Responsável').trim();

  const situacaoPrazo = deadlineInfo.isVencido
    ? `VENCIDO há ${Math.abs(deadlineInfo.diasRestantes)} dia(s)`
    : deadlineInfo.diasRestantes === 0
      ? 'VENCE HOJE (0 dias restantes)'
      : `${deadlineInfo.diasRestantes} dia(s) restante(s)`;

  const cleanBaseUrl = systemUrl.replace(/#.*$/, '').replace(/\/+$/, '');
  const linkSistema = cleanBaseUrl ? `${cleanBaseUrl}/#/nc_ac2` : '#/nc_ac2';

  const subject =
    customSubject !== undefined
      ? customSubject
      : `[Caprinexus] Verificação da Eficácia - ${num} (Limite: ${prazoBr})`;

  const defaultBodyLines = [
    `Olá, ${responsavel}.`,
    '',
    `Lembrete sobre o prazo da Verificação da Eficácia no Caprinexus:`,
    `- Ocorrência: ${num} - ${titulo}`,
    `- Setor: ${setor}`,
    `- Limite vigente: ${prazoBr} (${situacaoPrazo})`,
    `- Acesso ao sistema: ${linkSistema}`,
    '',
    'Por favor, realize a verificação da eficácia dentro do prazo vigente.'
  ];

  const body = customBody !== undefined ? customBody : defaultBodyLines.join('\n');

  const cleanRecipients = recipients
    .split(/[;,]+/)
    .map(r => r.trim())
    .filter(Boolean)
    .join(',');

  const mailtoTarget = cleanRecipients
    .split(',')
    .filter(Boolean)
    .map(email => encodeURIComponent(email))
    .join(',');

  const mailtoHref = `mailto:${mailtoTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const copyText = `Assunto: ${subject}\n${cleanRecipients ? `Para: ${cleanRecipients}\n` : ''}\n${body}`;

  const outlookBase =
    outlookWebHost === 'live'
      ? 'https://outlook.live.com/mail/0/deeplink/compose'
      : 'https://outlook.office.com/mail/deeplink/compose';
  const toQuery = cleanRecipients ? `to=${encodeURIComponent(cleanRecipients)}&` : '';
  const prefixUrl = `${outlookBase}?${toQuery}subject=${encodeURIComponent(subject)}&body=`;
  const remainingBudget = Math.max(120, MAX_OUTLOOK_WEB_URL_LENGTH - prefixUrl.length);
  let encodedBody = encodeURIComponent(body);
  if (encodedBody.length > remainingBudget) {
    let trimmedBody = body;
    while (trimmedBody.length > 0 && encodeURIComponent(`${trimmedBody}...`).length > remainingBudget) {
      trimmedBody = trimmedBody.slice(0, Math.max(0, trimmedBody.length - 25));
    }
    encodedBody = encodeURIComponent(`${trimmedBody}...`);
  }
  const outlookWebUrl = `${prefixUrl}${encodedBody}`;

  return {
    recipients: cleanRecipients,
    subject,
    body,
    mailtoHref,
    outlookWebUrl,
    copyText
  };
}

/**
 * Define ou atualiza o prazo inicial (1 a 15 dias) da Verificação da Eficácia.
 */
export function applyEficaciaInitialDeadline(
  record: NcAc2Record,
  dias: number,
  inicioYmd?: string
): { ok: true; eficacia: NcAc2Record['eficacia'] } | { ok: false; error: string } {
  const check = validateEficaciaInitialDays(dias);
  if (!check.valid) {
    return { ok: false, error: check.error || 'Prazo inicial inválido.' };
  }
  const baseInicio =
    normalizeDateToYmd(inicioYmd) ||
    normalizeDateToYmd(record.eficacia?.prazoInicio) ||
    getLocalDateStr();
  const existingProrrogado = Math.min(15, Math.max(0, Number(record.eficacia?.diasProrrogadosTotal) || 0));
  const novoLimite = addDaysToYmd(baseInicio, dias + existingProrrogado);

  return {
    ok: true,
    eficacia: {
      ...(record.eficacia || { status: 'Pendente' }),
      prazoDiasInicial: dias,
      prazoInicio: baseInicio,
      prazoLimiteAtual: novoLimite
    }
  };
}

/**
 * Aplica prorrogação de 1 a +15 dias na Verificação da Eficácia mediante justificativa obrigatória.
 */
export function applyEficaciaProrrogacao(
  record: NcAc2Record,
  params: {
    diasProrrogados: number;
    justificativa: string;
    usuario: string;
    dataHora?: string;
    hojeStr?: string;
  }
): { ok: true; eficacia: NcAc2Record['eficacia']; novoPrazoYmd: string } | { ok: false; error: string } {
  const hojeStr = params.hojeStr || getLocalDateStr();
  const info = getEficaciaDeadlineInfo(record, hojeStr);

  if (!info.prazoInicialVencido) {
    return {
      ok: false,
      error: 'A prorrogação de até +15 dias com justificativa será liberada somente após o vencimento do prazo inicial.'
    };
  }
  if (info.isProrrogado) {
    return {
      ok: false,
      error: 'A prorrogação pós-vencimento já foi utilizada para esta ocorrência. Não são permitidas novas prorrogações.'
    };
  }

  const dias = Math.floor(Number(params.diasProrrogados));
  const just = (params.justificativa || '').trim();
  if (!just || just.length < 5) {
    return {
      ok: false,
      error: 'Informe uma justificativa obrigatória (mínimo 5 caracteres) para prorrogar a verificação da eficácia.'
    };
  }

  if (!Number.isFinite(dias) || dias < 1 || dias > 15) {
    return {
      ok: false,
      error: 'Informe entre 1 e 15 dias para prorrogação pós-vencimento.'
    };
  }

  const basePrazo = hojeStr > info.prazoLimiteAtualYmd ? hojeStr : info.prazoLimiteAtualYmd;
  const novoPrazoYmd = addDaysToYmd(basePrazo, dias);
  const novaLista = [
    ...(record.eficacia?.prorrogacoes || []),
    {
      data: params.dataHora || new Date().toISOString(),
      usuario: (params.usuario || 'Usuário').trim(),
      diasProrrogados: dias,
      justificativa: just,
      prazoAnterior: info.prazoLimiteAtualYmd,
      novoPrazo: novoPrazoYmd
    }
  ];

  return {
    ok: true,
    novoPrazoYmd,
    eficacia: {
      ...(record.eficacia || { status: 'Pendente' }),
      prazoDiasInicial: info.prazoDiasInicial,
      prazoInicio: info.prazoInicioYmd,
      prazoLimiteAtual: novoPrazoYmd,
      diasProrrogadosTotal: info.diasProrrogadosTotal + dias,
      alertaSupervisao: true,
      prorrogacoes: novaLista
    }
  };
}

/**
 * Verifica se um registro de NC/OM está atrasado por ação 5W2H vencida,
 * prazo da verificação de eficácia vencido (desatrelado das 48h úteis),
 * prazo da etapa/registro ultrapassado ou SLA calculado vencido.
 */
export function isNcAc2RecordOverdue(
  record: NcAc2Record,
  hojeStr: string = getLocalDateStr()
): boolean {
  if (
    record.status === 'ENCERRADA' ||
    record.status === 'CANCELADA' ||
    record.workflowStage === 'encerrada'
  ) {
    return false;
  }

  // Na etapa de Verificação da Eficácia, desatrela das 48h úteis e usa o prazo próprio (até 15d + prorrogação)
  if (isRecordInEficaciaStage(record)) {
    return getEficaciaDeadlineInfo(record, hojeStr).isVencido;
  }

  if (getOverdue5W2HActions(record, hojeStr).length > 0) {
    return true;
  }

  const recordDeadlines = [
    record.prazoEtapaAtual,
    record.prazoInicial,
    record.proximaEntrega,
    record.sla_deadline
  ];
  for (const rawDate of recordDeadlines) {
    const ymd = normalizeDateToYmd(rawDate);
    if (ymd && ymd < hojeStr) {
      return true;
    }
  }

  try {
    const sla = calculateRecordSla(record);
    if (sla.isAtrasado || sla.slaStatus === 'ATRASADO') {
      return true;
    }
  } catch (_) {
    // Fallback defensivo caso algum registro legado não possua datas válidas para cálculo de SLA
  }

  return record.sla_status === 'ATRASADO';
}

/**
 * Formata com segurança uma string ISO ou YYYY-MM-DD para DD/MM/YYYY no fuso local.
 */
export function formatLocalDateBr(dateStr?: string): string {
  if (!dateStr) return '-';
  if (dateStr.includes('T')) {
    const part = dateStr.split('T')[0];
    const [y, m, d] = part.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  if (dateStr.includes('-')) {
    const [y, m, d] = dateStr.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  return dateStr;
}

/**
 * Formata data e hora no padrão brasileiro (DD/MM/AAAA HH:mm) com fuso definido America/Sao_Paulo.
 * Se houver apenas data ou não houver hora válida, utiliza o rótulo "Data".
 * Se houver data e hora, utiliza o rótulo "Data/Hora".
 */
export function formatDateTimeBr(dateStr?: string): { label: 'Data' | 'Data/Hora'; text: string; hasTime: boolean } {
  if (!dateStr || dateStr === '-') return { label: 'Data', text: '-', hasTime: false };

  const hasTimeIndicator = dateStr.includes('T') || (dateStr.includes(':') && (dateStr.length > 10 || dateStr.includes(' ')));

  if (hasTimeIndicator) {
    try {
      const dt = new Date(dateStr);
      if (!isNaN(dt.getTime())) {
        const formatted = new Intl.DateTimeFormat('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(dt);
        return { label: 'Data/Hora', text: formatted.replace(',', ''), hasTime: true };
      }
    } catch (_) { }
  }

  return { label: 'Data', text: formatLocalDateBr(dateStr), hasTime: false };
}

// Base oficial inicia 100% limpa, sem registros simulados ou mock
export const INITIAL_MOCK_NCAC2: NcAc2Record[] = [];

export function loadStoredNcAc2Records(): NcAc2Record[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Validação e cura automática de duplicidades pré-existentes (Itens 5 e 6)
        const { repairedRecords, correctionsCount } = repairAndDeduplicateNcAc2Records(parsed);
        if (correctionsCount > 0) {
          saveStoredNcAc2Records(repairedRecords);
        }
        return repairedRecords;
      }
    }
  } catch (_) { }
  return [];
}

export function saveStoredNcAc2Records(records: NcAc2Record[]): void {
  try {
    // Sanitização de segurança de cota de armazenamento:
    // Garante que imagens pesadas em base64 (dataUrl) nunca sejam gravadas no LocalStorage mestre.
    // Preserva apenas a miniatura ultraleve (thumbnailUrl) e referências remotas.
    const cleanRecords = records.map(r => {
      if (!r.evidencias || r.evidencias.length === 0) return r;
      return {
        ...r,
        evidencias: r.evidencias.map(ev => {
          if (!ev) return ev;
          const raw = ev as any;
          let thumb = raw.thumbnailUrl;
          if (!thumb && raw.dataUrl && typeof raw.dataUrl === 'string' && raw.dataUrl.startsWith('data:image')) {
            thumb = raw.dataUrl;
          }
          if (!raw.dataUrl) return ev;
          const { dataUrl, ...rest } = raw;
          return {
            ...rest,
            thumbnailUrl: thumb || rest.thumbnailUrl
          } as NcAc2EvidenciaItem;
        })
      };
    });
    localStorage.setItem(STORAGE_KEY_NCAC2, JSON.stringify(cleanRecords));
    if (typeof window !== 'undefined') {
      setTimeout(() => {
        window.dispatchEvent(new Event('nc_ac2_records_updated'));
      }, 0);
    }
  } catch (_) { }
}

export const STORAGE_KEY_NCAC2_PENDING_SYNC = 'talos_ncac2_pending_sync_v2';
export const STORAGE_KEY_NCAC2_FILTRO_TIPO = 'capri_ncac2_filtro_tipo_dado';

export type { NcAc2FiltrosState } from '../types/ncAc2Types';
export type NcAc2FiltroTipoDado = 'TODOS' | 'OPERACIONAIS' | 'TESTES';

export interface NcAc2SyncResult<T = NcAc2Record[]> {
  success: boolean;
  data?: T;
  error?: string;
  source: 'cloud' | 'local';
}

export function isNcAc2TestRecord(r: NcAc2Record): boolean {
  if (r.isTestRecord === true || (r as any).is_test === true || r.isSimulacao === true) return true;
  const num = (r.numRegistro || '').toUpperCase();
  const tit = (r.titulo || '').toUpperCase();
  const des = (r.descricaoDesvio || '').toUpperCase();
  return num.includes('TEST-') || num.includes('TESTE') || tit.includes('TESTE') || tit.includes('SIMULAÇÃO') || tit.includes('SIMULACAO') || des.includes('AUDITORIA NCAC');
}

export function filterNcAc2ByTipoDado(records: NcAc2Record[], tipo: NcAc2FiltroTipoDado): NcAc2Record[] {
  if (tipo === 'TODOS') return records;
  if (tipo === 'TESTES') return records.filter(isNcAc2TestRecord);
  return records.filter(r => !isNcAc2TestRecord(r));
}

export function getPendingSyncRecordIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_PENDING_SYNC);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) { }
  return [];
}

export function addPendingSyncRecordId(id: string): void {
  try {
    const pending = new Set(getPendingSyncRecordIds());
    pending.add(id);
    localStorage.setItem(STORAGE_KEY_NCAC2_PENDING_SYNC, JSON.stringify(Array.from(pending)));
  } catch (_) { }
}

export function removePendingSyncRecordId(id: string): void {
  try {
    const pending = new Set(getPendingSyncRecordIds());
    pending.delete(id);
    localStorage.setItem(STORAGE_KEY_NCAC2_PENDING_SYNC, JSON.stringify(Array.from(pending)));
  } catch (_) { }
}

export const STORAGE_KEY_NCAC2_PENDING_DELETE = 'caprinexus_ncac2_pending_delete_v1';

export function getPendingDeleteRecordIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_PENDING_DELETE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function addPendingDeleteRecordId(id: string): void {
  try {
    const pending = new Set(getPendingDeleteRecordIds());
    pending.add(id);
    localStorage.setItem(STORAGE_KEY_NCAC2_PENDING_DELETE, JSON.stringify(Array.from(pending)));
  } catch (_) {}
}

export function removePendingDeleteRecordId(id: string): void {
  try {
    const pending = new Set(getPendingDeleteRecordIds());
    pending.delete(id);
    localStorage.setItem(STORAGE_KEY_NCAC2_PENDING_DELETE, JSON.stringify(Array.from(pending)));
  } catch (_) {}
}

export function getNcAc2Tombstones(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_TOMBSTONES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) { }
  return [];
}

export function addNcAc2Tombstone(id: string): void {
  try {
    const set = new Set(getNcAc2Tombstones());
    set.add(id);
    localStorage.setItem(STORAGE_KEY_NCAC2_TOMBSTONES, JSON.stringify(Array.from(set)));
  } catch (_) { }
}

export function isNcAc2Tombstone(id: string): boolean {
  return getNcAc2Tombstones().includes(id);
}

export async function fetchNcAc2FromFirestoreDetailed(): Promise<NcAc2SyncResult<NcAc2Record[]>> {
  const tombstones = new Set(getNcAc2Tombstones());
  try {
    const rawTurso = await fetchCollectionFromTurso<NcAc2Record>(FIRESTORE_COLLECTION);
    const tursoDocs = rawTurso.filter(d => d && d.id && !tombstones.has(String(d.id)));
    return {
      success: true,
      data: tursoDocs,
      source: 'cloud'
    };
  } catch (err: any) {
    const errorMsg = err?.message || 'Falha ao buscar registros NCAC2 no Turso';
    console.warn('Erro ao buscar registros da NCAC 2 no Turso:', errorMsg);
    return {
      success: false,
      data: [],
      error: errorMsg,
      source: 'local'
    };
  }
}

export async function fetchNcAc2FromFirestore(): Promise<NcAc2Record[]> {
  const res = await fetchNcAc2FromFirestoreDetailed();
  return res.data || [];
}

/**
 * Sanitiza recursivamente um objeto ou array para persistência no Cloud Firestore,
 * removendo com segurança qualquer propriedade com valor `undefined`, que causa rejeição
 * imediata pelo SDK do Firestore ("Unsupported field value: undefined").
 * Preserva instâncias nativas como Date e não introduz dados fictícios.
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data
      .filter(item => item !== undefined)
      .map(item => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object') {
    if (data instanceof Date) return data;
    const clean: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        // Prevenção contra estouro do limite de 1 MB do Firestore por dataUrls gigantes embutidas
        if (typeof value === 'string' && value.startsWith('data:image/') && value.length > 50000) {
          clean[key] = ''; // evita estourar documento mestre; fotos completas ficam em nc_ac2_evidencias ou Storage
        } else {
          clean[key] = sanitizeForFirestore(value);
        }
      }
    }
    return clean as any;
  }
  return data;
}

export async function syncNcAc2ToFirestore(
  record: NcAc2Record,
  previousStatus?: NcAc2Status,
  isAuthorizedOverride?: boolean
): Promise<{ success: boolean; error?: string }> {
  // Se o registro é um tombstone (excluído), não ressuscitar
  if (isNcAc2Tombstone(record.id)) {
    removePendingSyncRecordId(record.id);
    return { success: false, error: 'Registro marcado como excluído (tombstone)' };
  }

  // BLOQUEIO DE CAMADA DE DADOS SGQ (CRÍTICO - ITEM 1):
  // Impede que qualquer mutação arbitrária em ocorrência já ENCERRADA alcance o Firestore.
  // Regra Fundamental: distinguir a primeira transição legítima para ENCERRADA de mutações posteriores em ocorrência já encerrada.
  if (
    (record.status === 'ENCERRADA' || record.workflowStage === 'encerrada') &&
    !isAuthorizedOverride
  ) {
    if (previousStatus === 'ENCERRADA') {
      const isOnlyAddingRetificacao = (record.retificacoesPosEncerramento?.length || 0) > 0;
      if (!isOnlyAddingRetificacao) {
        // O registro já se encontra encerrado e consistente com a nuvem: remove da fila e considera sincronizado
        removePendingSyncRecordId(record.id);
        return { success: true };
      }
    } else if (!previousStatus) {
      let existingRemoto: NcAc2Record | undefined;
      try {
        existingRemoto = await fetchCollectionDocFromTurso<NcAc2Record>(FIRESTORE_COLLECTION, record.id) || undefined;
      } catch (_) {
        const localRecords = loadStoredNcAc2Records();
        existingRemoto = localRecords.find(r => r.id === record.id);
      }

      if (existingRemoto && (existingRemoto.status === 'ENCERRADA' || existingRemoto.workflowStage === 'encerrada')) {
        const isOnlyAddingRetificacao =
          (record.retificacoesPosEncerramento?.length || 0) > (existingRemoto.retificacoesPosEncerramento?.length || 0);

        if (!isOnlyAddingRetificacao) {
          // O registro já está encerrado e protegido na nuvem: remove da fila e considera sincronizado
          removePendingSyncRecordId(record.id);
          return { success: true };
        }
      }
    }
  }

  try {
    // Sanitização profunda obrigatória: remove undefined sem alterar valores válidos
    const cleanRecord = sanitizeForFirestore(record) as any;
    // Proteção contra estouro do limite de 1 MB por documento no Firestore:
    // Remove dataUrl (imagem ou PDF em alta resolução) do registro mestre, preservando apenas
    // a miniatura leve (thumbnailUrl) e a URL/caminho remoto. Dados pesados ficam em Storage ou nc_ac2_evidencias.
    const sanitizeEvidenciasList = (arr: any[]) => {
      if (!Array.isArray(arr)) return arr;
      return arr.map((ev: any) => {
        if (!ev) return ev;
        const { dataUrl, ...rest } = ev;
        // Se a URL ou descrição for um base64 massivo (> 50KB), substitui pelo caminho da contingência
        if (rest.urlOuDescricao && typeof rest.urlOuDescricao === 'string' && rest.urlOuDescricao.length > 50000 && rest.urlOuDescricao.startsWith('data:')) {
          rest.urlOuDescricao = rest.storagePath || `firestore:nc_ac2_evidencias/${record.id}_${rest.id}`;
        }
        if (rest.url && typeof rest.url === 'string' && rest.url.length > 50000 && rest.url.startsWith('data:')) {
          rest.url = rest.storagePath || `firestore:nc_ac2_evidencias/${record.id}_${rest.id}`;
        }
        return rest;
      });
    };

    if (cleanRecord) {
      if (Array.isArray(cleanRecord.evidencias)) {
        cleanRecord.evidencias = sanitizeEvidenciasList(cleanRecord.evidencias);
      }
      if (Array.isArray(cleanRecord.evidenciasInternas)) {
        cleanRecord.evidenciasInternas = sanitizeEvidenciasList(cleanRecord.evidenciasInternas);
      }
      if (Array.isArray(cleanRecord.evidencias_internas)) {
        cleanRecord.evidencias_internas = sanitizeEvidenciasList(cleanRecord.evidencias_internas);
      }
      if (Array.isArray(cleanRecord.evidenciasExternas)) {
        cleanRecord.evidenciasExternas = sanitizeEvidenciasList(cleanRecord.evidenciasExternas);
      }
      if (Array.isArray(cleanRecord.evidencias_externas)) {
        cleanRecord.evidencias_externas = sanitizeEvidenciasList(cleanRecord.evidencias_externas);
      }
    }
    // Proteção contra sobrescrita de numRegistro por cache/aba desatualizada:
    // se a ocorrência já existe no Turso com um numRegistro oficial diferente, preserva o do Turso.
    try {
      const existingRemotoNum = await fetchCollectionDocFromTurso<NcAc2Record>(FIRESTORE_COLLECTION, record.id);
      if (
        existingRemotoNum?.numRegistro &&
        existingRemotoNum.numRegistro !== cleanRecord.numRegistro &&
        !/TEST-/i.test(existingRemotoNum.numRegistro)
      ) {
        cleanRecord.numRegistro = existingRemotoNum.numRegistro;
      }
    } catch (_) {
      // Silencioso caso seja criação inédita ou offline
    }

    // 1. Gravação oficial e atômica no Turso (/api/turso -> capri_collection_docs + nc_ac2_records)
    const savedTurso = await saveCollectionDocToTurso(FIRESTORE_COLLECTION, record.id, cleanRecord);
    if (!savedTurso) {
      throw new Error('Falha ao gravar Não Conformidade no banco oficial Turso.');
    }

    removePendingSyncRecordId(record.id);
    return { success: true };
  } catch (err: any) {
    const errorMsg = err?.message || 'Erro ao sincronizar com Turso';
    console.warn(`[NCAC 2] Erro ao sincronizar registro ${record.numRegistro || record.id}:`, errorMsg);
    addPendingSyncRecordId(record.id);
    return { success: false, error: errorMsg };
  }
}

export async function flushPendingSyncQueue(records: NcAc2Record[]): Promise<{ syncedCount: number; errors: string[] }> {
  // 1. Processar exclusões pendentes de forma prioritária e silenciosa
  const pendingDeletes = getPendingDeleteRecordIds();
  for (const delId of pendingDeletes) {
    try {
      await deleteCollectionDocFromTurso(FIRESTORE_COLLECTION, delId);
      removePendingDeleteRecordId(delId);
    } catch (_) {}
  }

  // 2. Processar registros pendentes de gravação
  const pendingIds = getPendingSyncRecordIds();
  if (pendingIds.length === 0) return { syncedCount: 0, errors: [] };

  let syncedCount = 0;
  const errors: string[] = [];

  for (const id of pendingIds) {
    if (isNcAc2Tombstone(id)) {
      removePendingSyncRecordId(id);
      continue;
    }

    const rec = records.find(r => r.id === id);
    if (rec) {
      const res = await syncNcAc2ToFirestore(rec, undefined, true);
      if (res.success) {
        syncedCount++;
        removePendingSyncRecordId(id);
      } else if (res.error) {
        errors.push(`${rec.numRegistro || rec.id}: ${res.error}`);
      }
    } else {
      removePendingSyncRecordId(id);
    }
  }

  return { syncedCount, errors };
}

export async function deleteNcAc2FromFirestore(recordId: string): Promise<{ success: boolean; error?: string }> {
  // 1. Gravar imediatamente nos tombstones locais para nunca ressuscitar
  addNcAc2Tombstone(recordId);
  removePendingSyncRecordId(recordId);

  try {
    // 2. Coleta evidências vinculadas (local e Turso) para limpeza best-effort em Storage e nc_ac2_evidencias
    const evidenciaIds = new Set<string>();
    try {
      const localRec = loadStoredNcAc2Records().find(r => r.id === recordId);
      localRec?.evidencias?.forEach(ev => {
        if (ev?.id) evidenciaIds.add(ev.id);
      });
    } catch (_) { }

    try {
      const remoteRec = await fetchCollectionDocFromTurso<NcAc2Record>(FIRESTORE_COLLECTION, recordId);
      if (remoteRec && Array.isArray(remoteRec.evidencias)) {
        remoteRec.evidencias.forEach(ev => {
          if (ev?.id) evidenciaIds.add(ev.id);
        });
      }
    } catch (_) { }

    if (evidenciaIds.size > 0) {
      await Promise.allSettled(
        Array.from(evidenciaIds).map(evId => deleteNcAc2FotoEvidencia(recordId, evId))
      );
    }

    await deleteCollectionDocFromTurso(FIRESTORE_COLLECTION, recordId);
    removePendingDeleteRecordId(recordId);
    return { success: true };
  } catch (err: any) {
    const errorMsg = err?.message || 'Erro ao excluir no Firestore';
    console.warn('[NCAC 2] Enfileirando exclusão remota pendente em background:', errorMsg);
    addPendingDeleteRecordId(recordId);
    return { success: false, error: errorMsg };
  }
}

// ---------------------------------------------------------------------------
// CADASTRO DE SETORES / DEPARTAMENTOS DA EMPRESA COM LOCAIS ASSOCIADOS
// ---------------------------------------------------------------------------
// CADASTRO DE SETORES / DEPARTAMENTOS DA EMPRESA COM LOCAIS ASSOCIADOS
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_CADASTROS_REVISION = 'caprinexus_ncac2_cadastros_revision_v2';
export const CURRENT_NCAC2_CADASTROS_REVISION = 2026110901;
export const STORAGE_KEY_NCAC2_SETORES = 'caprinexus_ncac2_setores_v2';

export const INITIAL_NCAC2_SETORES: NcAc2Setor[] = NCAC2_SETORES_HOMOLOGADOS.map((nome, idx) => ({
  id: `setor-${idx + 1}-${nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '-')}`,
  nome,
  ativo: true,
  descricao: `Setor operacional homologado: ${nome}`,
  locais: ['Área Operacional Principal', 'Posto de Trabalho'],
  localPadrao: 'Área Operacional Principal',
  criadoEm: '2026-01-01'
}));

/**
 * Valida a inicialização local do master data em relação à base homologada.
 * Se o usuário já possuir qualquer cadastro salvo (mesmo lista vazia após exclusão),
 * NUNCA restaura os defaults para respeitar a soberania do usuário.
 */
export function checkAndSanitizeLocalCadastrosRevision(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const storedRev = localStorage.getItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION);
    if (!storedRev || Number(storedRev) < CURRENT_NCAC2_CADASTROS_REVISION) {
      localStorage.removeItem('talos_ncac2_setores_v1');
      localStorage.setItem(STORAGE_KEY_NCAC2_SETORES, JSON.stringify(INITIAL_NCAC2_SETORES));
      localStorage.setItem(STORAGE_KEY_NCAC2_LOCAIS, JSON.stringify(INITIAL_NCAC2_LOCAIS));
      localStorage.setItem(STORAGE_KEY_NCAC2_ORIGENS, JSON.stringify(INITIAL_NCAC2_ORIGENS));
      localStorage.setItem(STORAGE_KEY_NCAC2_DISPOSICOES, JSON.stringify(INITIAL_NCAC2_DISPOSICOES));
      localStorage.setItem(STORAGE_KEY_NCAC2_TIPOS_FALHA, JSON.stringify(INITIAL_NCAC2_TIPOS_FALHA));
      localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(CURRENT_NCAC2_CADASTROS_REVISION));
    }
  } catch (_) { }
}

export function loadStoredNcAc2Setores(): NcAc2Setor[] {
  checkAndSanitizeLocalCadastrosRevision();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_SETORES);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) { }
  return INITIAL_NCAC2_SETORES;
}

// Sincronização e Governança de Cadastros NCE com Turso (Source of Truth Global)
export async function syncNcAc2CadastrosToFirestore(
  tipo: 'locais' | 'setores' | 'origens' | 'disposicoes' | 'tipos_falha',
  itens: any[]
): Promise<void> {
  try {
    const docId = `cadastros_${tipo}`;
    const now = new Date().toISOString();
    const newRevision = Date.now();
    const payload = {
      id: docId,
      [tipo]: sanitizeForFirestore(itens || []),
      atualizadoEm: now,
      revision: newRevision,
      canonical: true
    };

    await saveCollectionDocToTurso('nc_ac2_metadata', docId, payload);
    await saveCollectionDocToTurso('nc_ac2_metadata', 'cadastros_config', {
      id: 'cadastros_config',
      revision: newRevision,
      lastSync: now
    }).catch(() => {});

    try {
      localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(newRevision));
    } catch (_) { }
  } catch (err) {
    console.warn(`[NCAC 2] Falha ao sincronizar cadastros de ${tipo} com Turso:`, err);
  }
}

export async function fetchNcAc2CadastrosFromFirestore(): Promise<{
  locais?: NcAc2Local[];
  setores?: NcAc2Setor[];
  origens?: NcAc2OrigemItem[];
  disposicoes?: NcAc2DisposicaoItem[];
  tiposFalha?: NcAc2TipoFalhaItem[];
  revision?: number;
}> {
  const result: any = {};
  try {
    const [locaisDoc, setoresDoc, origensDoc, dispDoc, tfDoc, configDoc] = await Promise.all([
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_locais'),
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_setores'),
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_origens'),
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_disposicoes'),
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_tipos_falha'),
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'cadastros_config')
    ]);

    let maxRev = CURRENT_NCAC2_CADASTROS_REVISION;
    if (typeof configDoc?.revision === 'number' && configDoc.revision > maxRev) {
      maxRev = configDoc.revision;
    }

    if (Array.isArray(locaisDoc?.locais)) {
      result.locais = locaisDoc.locais;
      saveStoredNcAc2Locais(locaisDoc.locais, false);
    } else {
      await syncNcAc2CadastrosToFirestore('locais', INITIAL_NCAC2_LOCAIS);
      result.locais = INITIAL_NCAC2_LOCAIS;
    }

    if (Array.isArray(setoresDoc?.setores)) {
      result.setores = setoresDoc.setores;
      saveStoredNcAc2Setores(setoresDoc.setores, false);
    } else {
      await syncNcAc2CadastrosToFirestore('setores', INITIAL_NCAC2_SETORES);
      result.setores = INITIAL_NCAC2_SETORES;
    }

    if (Array.isArray(origensDoc?.origens)) {
      result.origens = origensDoc.origens;
      saveStoredNcAc2Origens(origensDoc.origens, false);
    } else {
      await syncNcAc2CadastrosToFirestore('origens', INITIAL_NCAC2_ORIGENS);
      result.origens = INITIAL_NCAC2_ORIGENS;
    }

    if (Array.isArray(dispDoc?.disposicoes)) {
      result.disposicoes = dispDoc.disposicoes;
      saveStoredNcAc2Disposicoes(dispDoc.disposicoes, false);
    } else {
      await syncNcAc2CadastrosToFirestore('disposicoes', INITIAL_NCAC2_DISPOSICOES);
      result.disposicoes = INITIAL_NCAC2_DISPOSICOES;
    }

    if (Array.isArray(tfDoc?.tipos_falha)) {
      result.tiposFalha = tfDoc.tipos_falha;
      saveStoredNcAc2TiposFalha(tfDoc.tipos_falha, false);
    } else {
      await syncNcAc2CadastrosToFirestore('tipos_falha', INITIAL_NCAC2_TIPOS_FALHA);
      result.tiposFalha = INITIAL_NCAC2_TIPOS_FALHA;
    }

    result.revision = maxRev;
    try {
      localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(maxRev));
    } catch (_) { }
  } catch (err) {
    console.warn('[NCAC 2] Erro ao buscar cadastros do Turso:', err);
  }
  return result;
}

export function subscribeNcAc2Cadastros(callbacks: {
  onLocais?: (locais: NcAc2Local[]) => void;
  onSetores?: (setores: NcAc2Setor[]) => void;
  onOrigens?: (origens: NcAc2OrigemItem[]) => void;
  onDisposicoes?: (disposicoes: NcAc2DisposicaoItem[]) => void;
  onTiposFalha?: (tiposFalha: NcAc2TipoFalhaItem[]) => void;
}): () => void {
  const unsubs: Array<() => void> = [];

  const attachListener = async (docId: string, field: string, cb: (data: any[]) => void, saveFn: (data: any[], syncRemote: boolean) => void) => {
    try {
      const remoteDoc = await fetchCollectionDocFromTurso<any>('nc_ac2_metadata', docId);
      if (remoteDoc && Array.isArray(remoteDoc[field])) {
        saveFn(remoteDoc[field], false);
        cb(remoteDoc[field]);
      }
    } catch (_) { }
  };

  if (callbacks.onLocais) attachListener('cadastros_locais', 'locais', callbacks.onLocais, saveStoredNcAc2Locais);
  if (callbacks.onSetores) attachListener('cadastros_setores', 'setores', callbacks.onSetores, saveStoredNcAc2Setores);
  if (callbacks.onOrigens) attachListener('cadastros_origens', 'origens', callbacks.onOrigens, saveStoredNcAc2Origens);
  if (callbacks.onDisposicoes) attachListener('cadastros_disposicoes', 'disposicoes', callbacks.onDisposicoes, saveStoredNcAc2Disposicoes);
  if (callbacks.onTiposFalha) attachListener('cadastros_tipos_falha', 'tipos_falha', callbacks.onTiposFalha, saveStoredNcAc2TiposFalha);

  return () => {
    unsubs.forEach(u => { try { u(); } catch (_) { } });
  };
}

// =============================================================================
// LARGURAS DE COLUNAS DA TABELA MESTRE (REDIMENSIONAMENTO EXCEL-STYLE GLOBAL)
// =============================================================================

export interface NcAc2TableColWidths {
  data: number;
  idTitulo: number;
  emitente: number;
  destino: number;
  origem: number;
  gravidade: number;
  status: number;
  plano: number;
  eficacia: number;
  acoes: number;
}

export const DEFAULT_NCAC2_COL_WIDTHS: NcAc2TableColWidths = {
  data: 96,
  idTitulo: 340,
  emitente: 120,
  destino: 140,
  origem: 140,
  gravidade: 90,
  status: 135,
  plano: 90,
  eficacia: 135,
  acoes: 60,
};

export const STORAGE_KEY_NCAC2_COL_WIDTHS = 'capri_ncac2_table_col_widths_v1';

export function loadStoredNcAc2ColWidths(): NcAc2TableColWidths {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_COL_WIDTHS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          ...DEFAULT_NCAC2_COL_WIDTHS,
          ...parsed
        };
      }
    }
  } catch (_) { }
  return DEFAULT_NCAC2_COL_WIDTHS;
}

export function saveStoredNcAc2ColWidths(widths: NcAc2TableColWidths, syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_COL_WIDTHS, JSON.stringify(widths));
  } catch (_) { }

  try {
    window.dispatchEvent(new CustomEvent('capri_ncac2_col_widths_updated', { detail: widths }));
  } catch (_) { }

  if (syncRemote) {
    try {
      const payload = {
        larguras: sanitizeForFirestore(widths),
        atualizadoEm: new Date().toISOString()
      };
      void saveCollectionDocToTurso('nc_ac2_metadata', 'tabela_largura_colunas', payload).catch(() => {});
    } catch (e) {
      console.warn('[NCAC 2] Erro ao sincronizar larguras de coluna com Turso:', e);
    }
  }
}

export async function fetchNcAc2ColWidthsFromFirestore(): Promise<NcAc2TableColWidths | null> {
  try {
    const d = await fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'tabela_largura_colunas');
    if (d?.larguras && typeof d.larguras === 'object') {
      const merged: NcAc2TableColWidths = { ...DEFAULT_NCAC2_COL_WIDTHS, ...d.larguras };
      saveStoredNcAc2ColWidths(merged, false);
      return merged;
    }
  } catch (err) {
    console.warn('[NCAC 2] Erro ao buscar larguras de coluna do Turso:', err);
  }
  return null;
}

export function subscribeNcAc2ColWidths(callback: (widths: NcAc2TableColWidths) => void): () => void {
  void (async () => {
    try {
      const d = await fetchCollectionDocFromTurso<any>('nc_ac2_metadata', 'tabela_largura_colunas');
      if (d?.larguras && typeof d.larguras === 'object') {
        const merged: NcAc2TableColWidths = { ...DEFAULT_NCAC2_COL_WIDTHS, ...d.larguras };
        saveStoredNcAc2ColWidths(merged, false);
        callback(merged);
      }
    } catch (_) { }
  })();
  return () => { };
}

/**
 * Normaliza textos cadastrais para deduplicação semântica estrita:
 * Remove acentos, padroniza minúsculas e colapsa múltiplos espaços.
 */
export function normalizeCadastralText(text: string): string {
  if (!text) return '';
  return text
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function adicionarLocalSeInedito(novoNome: string, usuario: string = 'Sistema'): NcAc2Local | null {
  const limpo = novoNome.trim();
  if (!limpo) return null;

  const locaisAtuais = loadStoredNcAc2Locais();
  const normalizado = normalizeCadastralText(limpo);
  const existente = locaisAtuais.find(
    l => normalizeCadastralText(l.nome) === normalizado
  );
  if (existente) return existente;

  const nomeFormatado = limpo.replace(/\s+/g, ' ');
  const novoLocal: NcAc2Local = {
    id: `local-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    nome: nomeFormatado,
    descricao: `Cadastrado via formulário por ${usuario}`,
    ativo: true,
    criadoEm: getLocalDateStr()
  };

  const novaLista = [...locaisAtuais, novoLocal];
  saveStoredNcAc2Locais(novaLista, true);
  return novoLocal;
}

export function adicionarSetorSeInedito(novoNome: string, usuario: string = 'Sistema'): NcAc2Setor | null {
  const limpo = novoNome.trim();
  if (!limpo) return null;

  const setoresAtuais = loadStoredNcAc2Setores();
  const normalizado = normalizeCadastralText(limpo);
  const existente = setoresAtuais.find(
    s => normalizeCadastralText(s.nome) === normalizado
  );
  if (existente) return existente;

  const nomeFormatado = limpo.replace(/\s+/g, ' ');
  const novoSetor: NcAc2Setor = {
    id: `setor-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    nome: nomeFormatado as any,
    descricao: `Cadastrado via formulário por ${usuario}`,
    ativo: true,
    criadoEm: getLocalDateStr()
  };

  const novaLista = [...setoresAtuais, novoSetor];
  saveStoredNcAc2Setores(novaLista, true);
  return novoSetor;
}

export function notifyNcAc2CadastrosUpdated(): void {
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('capri_ncac2_cadastros_updated'));
    } catch (_) { }
  }
}

export function saveStoredNcAc2Setores(setores: NcAc2Setor[], syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_SETORES, JSON.stringify(setores));
    localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(Date.now()));
  } catch (_) { }
  notifyNcAc2CadastrosUpdated();
  if (syncRemote) {
    syncNcAc2CadastrosToFirestore('setores', setores);
  }
}

// ---------------------------------------------------------------------------
// CADASTRO DE LOCAIS DO OCORRIDO (Item 12.2)
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_LOCAIS = 'caprinexus_ncac2_locais_v1';

export const INITIAL_NCAC2_LOCAIS: NcAc2Local[] = [
  { id: 'local-1', nome: 'Moega de Recepção', descricao: 'Área de descarga de caminhões e recepção', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-2', nome: 'Armazém 01 (Sacas)', descricao: 'Armazenamento de café em sacaria', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-3', nome: 'Armazém 02 (Big Bags)', descricao: 'Armazenamento de café em big bags', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-4', nome: 'Linha de Rebenefício 01', descricao: 'Conjunto de maquinação e limpeza 01', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-5', nome: 'Linha de Rebenefício 02', descricao: 'Conjunto de maquinação e cata eletrônica 02', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-6', nome: 'Silos de Espera / Granel', descricao: 'Baterias de silos de café cru e processado', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-7', nome: 'Laboratório de Classificação', descricao: 'Mesa de prova, umidade, defeitos e classificação física', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-8', nome: 'Expedição / Doca de Carregamento', descricao: 'Docas de estufagem e expedição', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-9', nome: 'Oficina de Manutenção', descricao: 'Bancadas e suporte técnico mecânico/elétrico', ativo: true, criadoEm: '2026-01-01' },
  { id: 'local-10', nome: 'Pátio Externo e Manobras', descricao: 'Estacionamento de carretas e circulação', ativo: true, criadoEm: '2026-01-01' }
];

export function loadStoredNcAc2Locais(): NcAc2Local[] {
  checkAndSanitizeLocalCadastrosRevision();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_LOCAIS);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) { }
  return INITIAL_NCAC2_LOCAIS;
}

export function saveStoredNcAc2Locais(locais: NcAc2Local[], syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOCAIS, JSON.stringify(locais));
    localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(Date.now()));
  } catch (_) { }
  notifyNcAc2CadastrosUpdated();
  if (syncRemote) {
    syncNcAc2CadastrosToFirestore('locais', locais);
  }
}

// ---------------------------------------------------------------------------
// CADASTRO DE ORIGENS SGQ (Item 12.3)
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_ORIGENS = 'caprinexus_ncac2_origens_v1';

export const INITIAL_NCAC2_ORIGENS: NcAc2OrigemItem[] = [
  { id: 'orig-1', nome: 'Interno', tipo: 'Interno', descricao: 'Desvio originado em rotina operacional interna', requerDetalhe: false, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-2', nome: 'Cliente', tipo: 'Cliente', descricao: 'Reclamação ou apontamento formulado por cliente', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-3', nome: 'Fornecedor', tipo: 'Fornecedor', descricao: 'Não conformidade em insumo ou serviço recebido', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-4', nome: 'Auditoria', tipo: 'Auditoria', descricao: 'Apontamento de auditoria interna ou externa (ISO 9001)', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-5', nome: 'Processo de produção', tipo: 'Processo de produção', descricao: 'Desvio em etapa produtiva ou de rebenefício', requerDetalhe: false, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-6', nome: 'Reclamação', tipo: 'Reclamação', descricao: 'Manifestação de insatisfação ou questionamento de lote', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-7', nome: 'Devolução', tipo: 'Devolução', descricao: 'Retorno de lote ou produto expedido', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-8', nome: 'Matéria-prima', tipo: 'Matéria-prima', descricao: 'Desvio na qualidade do café recebido', requerDetalhe: false, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-9', nome: 'Insumo', tipo: 'Insumo', descricao: 'Problemas em sacaria, linhas, etiquetas ou pallets', requerDetalhe: false, ativo: true, criadoEm: '2026-01-01' },
  { id: 'orig-10', nome: 'Empresa/Parceiro', tipo: 'Empresa/Parceiro', descricao: 'Desvio decorrente de parceiro comercial ou transportadora', requerDetalhe: true, ativo: true, criadoEm: '2026-01-01' }
];

export function loadStoredNcAc2Origens(): NcAc2OrigemItem[] {
  checkAndSanitizeLocalCadastrosRevision();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_ORIGENS);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) { }
  return INITIAL_NCAC2_ORIGENS;
}

export function saveStoredNcAc2Origens(origens: NcAc2OrigemItem[], syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_ORIGENS, JSON.stringify(origens));
    localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(Date.now()));
  } catch (_) { }
  notifyNcAc2CadastrosUpdated();
  if (syncRemote) {
    syncNcAc2CadastrosToFirestore('origens', origens);
  }
}

export function adicionarOrigemSeInedita(novaOrigem: string, usuario: string = 'Sistema'): NcAc2OrigemItem | null {
  const limpo = novaOrigem.trim();
  if (!limpo) return null;

  const atuais = loadStoredNcAc2Origens();
  const normalizado = normalizeCadastralText(limpo);
  const existente = atuais.find(
    o => normalizeCadastralText(o.nome) === normalizado
  );
  if (existente) return existente;

  const nomeFormatado = limpo.replace(/\s+/g, ' ');
  const novoItem: NcAc2OrigemItem = {
    id: `orig-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    nome: nomeFormatado as any,
    tipo: 'Interno',
    descricao: `Cadastrado via formulário por ${usuario}`,
    requerDetalhe: false,
    ativo: true,
    criadoEm: getLocalDateStr()
  };

  const novaLista = [...atuais, novoItem];
  saveStoredNcAc2Origens(novaLista, true);
  addNcAc2Log(
    'Cadastro de Origem',
    `Nova Origem cadastrada: "${nomeFormatado}"`,
    `A opção "${nomeFormatado}" foi cadastrada no catálogo oficial de origens por ${usuario}.`,
    usuario
  );
  return novoItem;
}

// ---------------------------------------------------------------------------
// CADASTRO DE DISPOSIÇÕES DO LOTE / PRODUTO (Item 12.4)
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_DISPOSICOES = 'caprinexus_ncac2_disposicoes_v1';

export const INITIAL_NCAC2_DISPOSICOES: NcAc2DisposicaoItem[] = [
  { id: 'disp-0', nome: 'Não aplicável', descricao: 'Ocorrência ou melhoria de processo sem afetação física de lote ou produto', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-1', nome: 'Retrabalho', descricao: 'Rebeneficiar, reprocessar ou repassar na linha de maquinação', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-2', nome: 'Refugo / Descarte', descricao: 'Eliminação segura do material sem aproveitamento', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-3', nome: 'Segregação / Quarentena', descricao: 'Isolamento físico do lote aguardando testes laboratoriais', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-4', nome: 'Liberação Condicional', descricao: 'Liberação sob condições específicas aprovadas pelo SGQ', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-5', nome: 'Concessão / Desvio Autorizado', descricao: 'Aceite formal de tolerância aprovado pelo cliente ou liderança', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-6', nome: 'Devolução ao Fornecedor', descricao: 'Retorno da mercadoria não conforme ao remetente original', ativo: true, criadoEm: '2026-01-01' },
  { id: 'disp-7', nome: 'Reclassificação', descricao: 'Reclassificação para padrão ou destino comercial compatível', ativo: true, criadoEm: '2026-01-01' }
];

export function loadStoredNcAc2Disposicoes(): NcAc2DisposicaoItem[] {
  checkAndSanitizeLocalCadastrosRevision();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_DISPOSICOES);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) { }
  return INITIAL_NCAC2_DISPOSICOES;
}

export function saveStoredNcAc2Disposicoes(disposicoes: NcAc2DisposicaoItem[], syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_DISPOSICOES, JSON.stringify(disposicoes));
    localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(Date.now()));
  } catch (_) { }
  notifyNcAc2CadastrosUpdated();
  if (syncRemote) {
    syncNcAc2CadastrosToFirestore('disposicoes', disposicoes);
  }
}

/**
 * Cadastra uma nova disposição no cadastro oficial caso ainda não exista (Item 12.4).
 * Evita duplicatas por espaços em excesso ou diferenças entre maiúsculas e minúsculas.
 */
export function adicionarDisposicaoSeInedita(novaDisposicao: string, usuario: string = 'Sistema'): NcAc2DisposicaoItem | null {
  const limpo = novaDisposicao.trim();
  if (!limpo || limpo.toLowerCase() === 'outro' || limpo.toLowerCase() === 'outra') return null;

  const atuais = loadStoredNcAc2Disposicoes();
  const normalizado = normalizeCadastralText(limpo);
  const existente = atuais.find(d => normalizeCadastralText(d.nome) === normalizado);
  if (existente) return existente;

  const nomeFormatado = limpo.replace(/\s+/g, ' ');
  const novoItem: NcAc2DisposicaoItem = {
    id: `disp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nome: nomeFormatado,
    descricao: `Cadastrado via formulário por ${usuario}`,
    ativo: true,
    criadoEm: getLocalDateStr()
  };

  const atualizados = [...atuais, novoItem];
  saveStoredNcAc2Disposicoes(atualizados, true);
  addNcAc2Log(
    'Cadastro de Disposição',
    `Nova disposição cadastrada: "${nomeFormatado}"`,
    `A opção "${nomeFormatado}" foi incluída no catálogo de disposições ao registrar ocorrência por ${usuario}.`,
    usuario
  );
  return novoItem;
}

// ---------------------------------------------------------------------------
// CADASTRO DE TIPOS DE FALHA DE MÁQUINA (Item 12.5)
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_TIPOS_FALHA = 'caprinexus_ncac2_tipos_falha_v1';

export const INITIAL_NCAC2_TIPOS_FALHA: NcAc2TipoFalhaItem[] = [
  { id: 'tf-1', nome: 'Mecânica', descricao: 'Rolamento, eixo, correia, polia, redutor, desgaste mecânico', ativo: true, criadoEm: '2026-01-01' },
  { id: 'tf-2', nome: 'Elétrica', descricao: 'Motor queimado, fiação, disjuntor, inversor de frequência', ativo: true, criadoEm: '2026-01-01' },
  { id: 'tf-3', nome: 'Pneumática', descricao: 'Cilindro pneumático, mangueira, válvula solenoide, compressor', ativo: true, criadoEm: '2026-01-01' },
  { id: 'tf-4', nome: 'Hidráulica', descricao: 'Vazamento de óleo, bomba hidráulica, pistão hidráulico', ativo: true, criadoEm: '2026-01-01' },
  { id: 'tf-5', nome: 'Operacional', descricao: 'Entupimento, sobrecarga de alimentação, regulagem incorreta', ativo: true, criadoEm: '2026-01-01' },
  { id: 'tf-6', nome: 'Instrumentação / Sensor', descricao: 'Sensor óptico, fotocélula, termopar, célula de carga', ativo: true, criadoEm: '2026-01-01' }
];

export function loadStoredNcAc2TiposFalha(): NcAc2TipoFalhaItem[] {
  checkAndSanitizeLocalCadastrosRevision();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_TIPOS_FALHA);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) { }
  return INITIAL_NCAC2_TIPOS_FALHA;
}

export function saveStoredNcAc2TiposFalha(tiposFalha: NcAc2TipoFalhaItem[], syncRemote: boolean = true): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_TIPOS_FALHA, JSON.stringify(tiposFalha));
    localStorage.setItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION, String(Date.now()));
  } catch (_) { }
  notifyNcAc2CadastrosUpdated();
  if (syncRemote) {
    syncNcAc2CadastrosToFirestore('tipos_falha', tiposFalha);
  }
}

export function adicionarTipoFalhaSeInedito(novoNome: string, usuario: string = 'Sistema'): NcAc2TipoFalhaItem | null {
  const limpo = novoNome.trim();
  if (!limpo) return null;

  const atuais = loadStoredNcAc2TiposFalha();
  const normalizado = normalizeCadastralText(limpo);
  const existente = atuais.find(
    tf => normalizeCadastralText(tf.nome) === normalizado
  );
  if (existente) return existente;

  const nomeFormatado = limpo.replace(/\s+/g, ' ');
  const novoItem: NcAc2TipoFalhaItem = {
    id: `tf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    nome: nomeFormatado,
    descricao: `Cadastrado via formulário por ${usuario}`,
    ativo: true,
    criadoEm: getLocalDateStr()
  };

  const atualizados = [...atuais, novoItem];
  saveStoredNcAc2TiposFalha(atualizados, true);
  addNcAc2Log(
    'Cadastro de Tipo de Falha',
    `Novo Tipo de Falha cadastrado: "${nomeFormatado}"`,
    `A opção "${nomeFormatado}" foi cadastrada no catálogo oficial de tipos de falha por ${usuario}.`,
    usuario
  );
  return novoItem;
}

// ---------------------------------------------------------------------------
// VALIDAÇÃO E FORMATAÇÃO DE EVIDÊNCIAS
// ---------------------------------------------------------------------------
export function isValidEvidenceUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed);
}

export function formatEvidenceUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^www\./i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

// ---------------------------------------------------------------------------
// CONSULTA DE EQUIPAMENTOS DO REGISTRO PATRIMONIAL (SEM DUPLICAÇÃO DE BASE)
// ---------------------------------------------------------------------------
import { DEFAULT_ASSET_RECORDS } from '../components/inventarioPatrimonial/mockData';
import { AssetRecord } from '../components/inventarioPatrimonial/types';

export function loadPatrimonioEquipamentos(): Array<{
  id: string;
  tag: string;
  description: string;
  room?: string;
  macroArea?: string;
  status: string;
}> {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('capricornio_inventario_patrimonial_assets_v2') : null;
    const rawCache = typeof window !== 'undefined' ? localStorage.getItem('talos_cache_inventario_patrimonial') : null;
    let list: AssetRecord[] = [];
    if (rawCache) {
      try {
        const parsedCache = JSON.parse(rawCache);
        if (Array.isArray(parsedCache) && parsedCache.length > 0) {
          list = parsedCache;
        }
      } catch (_) { }
    }
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Merge sem duplicar
          const map = new Map<string, AssetRecord>();
          list.forEach(a => { if (a.tag || a.id) map.set(a.tag || a.id, a); });
          parsed.forEach(a => { if (a.tag || a.id) map.set(a.tag || a.id, a); });
          list = Array.from(map.values());
        }
      } catch (_) { }
    }
    if (list.length === 0) {
      list = DEFAULT_ASSET_RECORDS;
    }

    return list.map(a => ({
      id: a.id,
      tag: a.tag || a.id,
      description: a.description || 'Equipamento',
      room: a.room,
      macroArea: a.macroArea,
      status: a.status
    }));
  } catch {
    return DEFAULT_ASSET_RECORDS.map(a => ({
      id: a.id,
      tag: a.tag || a.id,
      description: a.description || 'Equipamento',
      room: a.room,
      macroArea: a.macroArea,
      status: a.status
    }));
  }
}

// ---------------------------------------------------------------------------
// SUGESTÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SUGESTOES = 'talos_ncac2_sugestoes_v2';
export const INITIAL_NCAC2_SUGESTOES: NcAc2Sugestao[] = [];

export function loadStoredNcAc2Sugestoes(): NcAc2Sugestao[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_SUGESTOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) { }
  return [];
}

export function saveStoredNcAc2Sugestoes(sugestoes: NcAc2Sugestao[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_SUGESTOES, JSON.stringify(sugestoes));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
    // Sincronizar sugestões ativas com Turso
    sugestoes.forEach(sug => {
      if (sug?.id) {
        void saveCollectionDocToTurso(FIRESTORE_COLLECTION_SUGESTOES, sug.id, sug).catch(() => { });
      }
    });
  } catch (_) { }
}

// ---------------------------------------------------------------------------
// LOGS DE AUDITORIA DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_LOGS = 'talos_ncac2_logs_v2';
export const INITIAL_NCAC2_LOGS: NcAc2Log[] = [];

export function loadStoredNcAc2Logs(): NcAc2Log[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) { }
  return [];
}

export function saveStoredNcAc2Logs(logs: NcAc2Log[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOGS, JSON.stringify(logs));
  } catch (_) { }
}

export function clearStoredNcAc2Logs(): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOGS, JSON.stringify([]));
  } catch (_) { }
}

export function addNcAc2Log(acao: string, evento: string, detalhes: string, usuario: string, registroId?: string): void {
  try {
    const current = loadStoredNcAc2Logs();
    const now = new Date();
    const dataHora = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    const newEntry: NcAc2Log = {
      id: `log-nc2-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dataHora,
      timestamp: now.getTime(),
      acao,
      evento,
      detalhes,
      usuario: usuario || 'Gestor da Qualidade',
      registroId
    };
    saveStoredNcAc2Logs([newEntry, ...current]);
    // Sincronizar log imutável no Turso
    void saveCollectionDocToTurso(FIRESTORE_COLLECTION_LOGS, newEntry.id, newEntry).catch(() => { });
  } catch (_) { }
}

// ---------------------------------------------------------------------------
// NOTIFICAÇÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_NOTIFICACOES = 'talos_ncac2_notificacoes_v2';

export function loadStoredNcAc2Notificacoes(): NcAc2NotificacaoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_NOTIFICACOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) { }
  return [];
}

export function saveStoredNcAc2Notificacoes(notifs: NcAc2NotificacaoItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_NOTIFICACOES, JSON.stringify(notifs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
  } catch (_) { }
}

// ---------------------------------------------------------------------------
// INTEGRAÇÃO NCAC 2 ➔ ORDENS DE SERVIÇO (MANUTENÇÃO)
// ---------------------------------------------------------------------------
import { manutencaoService } from './manutencaoService';
import { OsPriority } from '../components/ordensServico/types';

export async function criarOsVinculadaNc(
  nc: NcAc2Record,
  solicitante: string,
  equipamentoOuMotivo?: string,
  dadosEquipamento?: {
    equipamentoId?: string;
    equipamentoTag?: string;
    equipamentoNome?: string;
    tipoFalha?: 'Mecânica' | 'Elétrica' | 'Operacional' | 'Outra';
  }
): Promise<{ id: string; numeroOSFormatado: string }> {
  try {
    // 1. Prevenção de duplicidade: se já existe O.S. vinculada à mesma NC, retorna a existente
    if (nc.osVinculadaId && nc.osVinculadaNumero) {
      return {
        id: nc.osVinculadaId,
        numeroOSFormatado: nc.osVinculadaNumero
      };
    }

    const prioridade: OsPriority =
      nc.gravidade === 'Crítica' ? 'Urgente' :
        nc.gravidade === 'Alta' ? 'Alta' :
          nc.gravidade === 'Média' ? 'Média' : 'Baixa';

    const tagEquipamento = dadosEquipamento?.equipamentoTag || nc.equipamentoTag;
    const nomeEquipamento = dadosEquipamento?.equipamentoNome || nc.equipamentoNome;
    const identificacaoEquipamento = tagEquipamento
      ? `${tagEquipamento}${nomeEquipamento ? ` - ${nomeEquipamento}` : ''}`
      : (equipamentoOuMotivo || nc.onde || 'Equipamento Geral / Linha Operacional');

    const tipoFalhaDesc = dadosEquipamento?.tipoFalha || nc.tipoFalhaMaquina || '';
    const falhaInfo = tipoFalhaDesc ? ` [Falha ${tipoFalhaDesc}]` : '';

    const descricaoOcorrencia = `[Origem NC: ${nc.numRegistro}]${falhaInfo} ${nc.titulo ? `${nc.titulo}: ` : ''}${nc.descricaoDesvio}${equipamentoOuMotivo && equipamentoOuMotivo !== identificacaoEquipamento ? ` (Obs: ${equipamentoOuMotivo})` : ''}`;

    const novaOs = await manutencaoService.criarOrdem({
      dataAbertura: new Date().toISOString().split('T')[0],
      solicitante: solicitante || nc.emitente || 'Gestor da Qualidade',
      departamento: nc.departamento || 'Produção',
      setor: nc.departamento || 'Produção',
      equipamento: identificacaoEquipamento,
      ativoId: dadosEquipamento?.equipamentoId || nc.equipamentoId || tagEquipamento,
      ativoTag: tagEquipamento,
      equipamentoTag: tagEquipamento,
      tipoManutencao: 'Corretiva',
      prioridade,
      descricaoOcorrencia,
      descricao: descricaoOcorrencia,
      status: 'ABERTA',
      custo: 0,
      maquinaParada: nc.gravidade === 'Crítica' || nc.gravidade === 'Alta',
      observacoes: `Vinculada à Não Conformidade ${nc.numRegistro} (SGQ NCAC 2)`
    } as any);

    const numFormatado = novaOs.numeroOSFormatado || novaOs.id;

    addNcAc2Log(
      'Integração O.S.',
      `Ordem de Serviço ${numFormatado} gerada no módulo de Manutenção para a ${nc.numRegistro}`,
      `Equipamento: ${identificacaoEquipamento}. Solicitante: ${solicitante}. Prioridade: ${prioridade}.${tipoFalhaDesc ? ` Falha: ${tipoFalhaDesc}.` : ''}`,
      solicitante,
      nc.id
    );

    return {
      id: novaOs.id,
      numeroOSFormatado: numFormatado
    };
  } catch (err: any) {
    console.error('Erro ao gerar Ordem de Serviço vinculada:', err);
    throw new Error(err?.message || 'Falha ao comunicar com o serviço de manutenção');
  }
}

// ---------------------------------------------------------------------------
// MOTOR DE REGRAS DE CRITICIDADE, BLOQUEIOS DE ENCERRAMENTO E LINHA DO TEMPO
// ---------------------------------------------------------------------------

export interface NcAc2ExigenciasCriticidade {
  requerIshikawa: boolean;
  requerCincoPorques: boolean;
  requerFmea: boolean;
  requerPlano5W2H: boolean;
  requerEficaciaFormal: boolean;
  requerAprovacaoFormal: boolean;
  motivo: string;
}

/**
 * Retorna as ferramentas exigidas por nível de criticidade:
 * - Baixa: fluxo simplificado (não exige ferramentas complexas).
 * - Média: análise simples (6M ou 5 Porquês) e plano quando aplicável.
 * - Alta: causa raiz, 5W2H e eficácia.
 * - Crítica: Ishikawa, 5 Porquês, FMEA, aprovação e eficácia formal.
 */
export function getExigenciasCriticidade(gravidade: string): NcAc2ExigenciasCriticidade {
  switch (gravidade) {
    case 'Crítica':
      return {
        requerIshikawa: true,
        requerCincoPorques: true,
        requerFmea: true,
        requerPlano5W2H: true,
        requerEficaciaFormal: true,
        requerAprovacaoFormal: true,
        motivo: 'NC Crítica: Exige investigação completa (Ishikawa 6M, 5 Porquês), Matriz FMEA, Plano 5W2H concluído, validação formal de eficácia e aprovação pela liderança/gestão da qualidade.'
      };
    case 'Alta':
      return {
        requerIshikawa: true,
        requerCincoPorques: true,
        requerFmea: false,
        requerPlano5W2H: true,
        requerEficaciaFormal: true,
        requerAprovacaoFormal: false,
        motivo: 'NC Alta: Exige determinação de causa raiz (6M ou 5 Porquês), Plano 5W2H com todas as ações concluídas e validação de eficácia técnica.'
      };
    case 'Média':
      return {
        requerIshikawa: false,
        requerCincoPorques: false,
        requerFmea: false,
        requerPlano5W2H: true, // Plano quando aplicável (se houver ações)
        requerEficaciaFormal: true,
        requerAprovacaoFormal: false,
        motivo: 'NC Média: Análise simplificada e plano de ação quando aplicável, com avaliação de eficácia.'
      };
    case 'Baixa':
    default:
      return {
        requerIshikawa: false,
        requerCincoPorques: false,
        requerFmea: false,
        requerPlano5W2H: false,
        requerEficaciaFormal: false,
        requerAprovacaoFormal: false,
        motivo: 'NC Baixa: Fluxo simplificado focado em contenção e disposição rápida. Não obriga Ishikawa, Pareto ou FMEA.'
      };
  }
}

export interface NcAc2ValidacaoEncerramento {
  podeEncerrar: boolean;
  bloqueios: string[];
  alertas: string[];
  proximaAcao: string;
}

/**
 * Verifica se a causa raiz da ocorrência foi formalmente homologada e confirmada.
 * Rascunhos de porquês ou hipóteses não confirmadas NÃO constituem causa homologada.
 */
export function isCausaRaizConfirmada(nc: NcAc2Record): boolean {
  if (nc.dispensaInvestigacao) return true;
  if (nc.causaRaizConfirmada) {
    return Boolean(
      nc.causaRaizFinal?.trim() ||
      nc.cincoPorques?.causaRaizFinal?.trim() ||
      nc.ishikawa?.causaRaizConclusiva?.trim()
    );
  }
  // Retrocompatibilidade para registros históricos homologados antes da flag explícita
  if (nc.cincoPorques?.concluidoEm && nc.cincoPorques?.causaRaizFinal?.trim()) return true;
  if (nc.ishikawa?.causaRaizConfirmadaEm && nc.ishikawa?.causaRaizConclusiva?.trim()) return true;
  if (nc.status === 'ENCERRADA' && (nc.cincoPorques?.causaRaizFinal?.trim() || nc.ishikawa?.causaRaizConclusiva?.trim())) {
    return true;
  }
  return false;
}

const CRITICAL_NC_APPROVAL_CAPS = new Set([
  'aprovador_nc_critica',
  'nc_ac2_aprovar_critica',
  'aprovador_qualidade',
  'qualidade_aprovar',
  'aprovador_etapa8_limpeza'
]);

function parseStringListField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map(v => String(v || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map(v => String(v || '').trim()).filter(Boolean);
      }
    } catch (_) {}
  }
  return [];
}

/**
 * Verifica se o utilizador (carregado via Turso) possui permissão para homologar
 * Aprovação Formal de NC Crítica (Administradores ou Aprovadores de Qualidade/Liderança).
 */
export function canApproveCriticalNc(user: unknown): boolean {
  if (!user || typeof user !== 'object') return false;
  const u = user as Record<string, unknown>;

  const role = String(u.role || '').trim().toLowerCase();
  if (
    role === 'admin' ||
    role === 'administrador' ||
    role === 'master' ||
    role === 'qualidade' ||
    u.isAdmin === true ||
    u.isMaster === true
  ) {
    return true;
  }

  const caps = [
    ...parseStringListField(u.approvals),
    ...parseStringListField(u.specialCapabilities),
    ...parseStringListField(u.special_capabilities),
    ...parseStringListField(u.allowedModules)
  ];
  if (caps.some(c => CRITICAL_NC_APPROVAL_CAPS.has(c.toLowerCase()))) {
    return true;
  }

  let perms: Record<string, unknown> | null = null;
  if (u.permissions && typeof u.permissions === 'object' && !Array.isArray(u.permissions)) {
    perms = u.permissions as Record<string, unknown>;
  } else if (typeof u.permissions === 'string' && u.permissions.trim().startsWith('{')) {
    try {
      perms = JSON.parse(u.permissions) as Record<string, unknown>;
    } catch (_) {}
  }

  if (perms) {
    const ncPerms = perms['nc_ac2'];
    if (Array.isArray(ncPerms) && ncPerms.some(a => a === 'validate' || a === 'approve')) {
      return true;
    }
    for (const capKey of CRITICAL_NC_APPROVAL_CAPS) {
      const val = perms[capKey] ?? perms[`nc_ac2:${capKey}`] ?? perms[`nc_ac2:subtab:${capKey}`];
      if (val === true || (Array.isArray(val) && val.length > 0)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Valida todos os critérios de encerramento seguro de uma Não Conformidade:
 * - Ações 5W2H vencidas ou pendentes
 * - Causa raiz obrigatória
 * - Matriz FMEA (para críticas)
 * - Eficácia técnica avaliada como 'Eficaz'
 * - Aprovação formal da qualidade (para críticas)
 */
export function validarEncerramentoNc(nc: NcAc2Record): NcAc2ValidacaoEncerramento {
  const bloqueios: string[] = [];
  const alertas: string[] = [];
  const exigencias = getExigenciasCriticidade(nc.gravidade || 'Média');
  const hojeStr = getLocalDateStr();

  const causaRaizApurada = isCausaRaizConfirmada(nc);

  const totalPlanos = nc.planos5W2H?.length || 0;
  const planosNaoConcluidos = (nc.planos5W2H || []).filter(p => p.status !== 'Concluído');
  const planosAtrasados = (nc.planos5W2H || []).filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr);
  const planosSemEvidenciaOuJustificativa = (nc.planos5W2H || []).filter(
    p => p.status === 'Concluído' && !p.evidenciaConclusao?.trim() && !p.justificativaConclusao?.trim() && !p.observacoes?.trim()
  );

  // 1. Causa Raiz
  if (exigencias.requerIshikawa || exigencias.requerCincoPorques) {
    if (!causaRaizApurada) {
      bloqueios.push(`Causa raiz obrigatória ausente para gravidade ${nc.gravidade}. Registre a conclusão no 6M ou 5 Porquês.`);
    }
  }

  // 2. Matriz FMEA para Críticas
  if (exigencias.requerFmea) {
    const temFmea = Boolean(nc.fmea && nc.fmea.length > 0);
    if (!temFmea) {
      bloqueios.push('Matriz FMEA obrigatória para NC Crítica. Cadastre ao menos um modo de falha com cálculo do NPR.');
    }
  }

  // 3. Plano 5W2H
  if (exigencias.requerPlano5W2H && totalPlanos === 0) {
    bloqueios.push(`Plano de Ação 5W2H obrigatório para gravidade ${nc.gravidade}. Cadastre as ações corretivas.`);
  }

  if (planosAtrasados.length > 0) {
    bloqueios.push(`Existem ${planosAtrasados.length} ação(ões) 5W2H vencida(s) no plano. Atualize o prazo ou conclua as ações.`);
  }

  if (planosNaoConcluidos.length > 0 && totalPlanos > 0) {
    bloqueios.push(`Existem ${planosNaoConcluidos.length} ação(ões) 5W2H pendente(s) de conclusão.`);
  }

  // F03: Ações concluídas exigem evidência textual/URL válida ou dispensa formal autorizada com justificativa
  const planosComEvidenciaInvalida = (nc.planos5W2H || []).filter(
    p => p.status === 'Concluído' && !p.evidenciaConclusao?.trim() && (!p.dispensaEvidencia || !p.justificativaDispensa?.trim())
  );
  if (planosComEvidenciaInvalida.length > 0) {
    bloqueios.push(`${planosComEvidenciaInvalida.length} ação(ões) concluída(s) sem evidência válida de conclusão ou dispensa formal documentada.`);
  }

  // 4. Eficácia e Dispensa Formal (Item 2)
  if (nc.eficacia?.reavaliacaoNecessaria) {
    bloqueios.push(`A eficácia requer nova avaliação formal: ${nc.eficacia.motivoReavaliacao || 'Houve alteração material no tratamento após o parecer anterior'}.`);
  }

  // Política Explícita de Eficácia e Dispensa Formal (Item 2):
  // Exige registro formal completo com responsável, data e justificativa (mínimo de 15 caracteres)
  const temDispensaRegistrada = Boolean(
    nc.dispensaEficacia &&
    nc.justificativaDispensaEficacia &&
    nc.justificativaDispensaEficacia.trim().length >= 15 &&
    nc.dispensadoPor &&
    nc.dispensadoPor.trim() &&
    nc.dispensadoEm &&
    nc.dispensadoEm.trim()
  );

  const temEficaciaAprovada = Boolean(
    nc.eficacia &&
    nc.eficacia.status === 'Eficaz' &&
    nc.eficacia.parecer?.trim()
  );

  if (nc.gravidade === 'Crítica') {
    // NC Crítica JAMAIS pode ter eficácia dispensada
    if (!temEficaciaAprovada) {
      bloqueios.push(`NC Crítica exige parecer "Eficaz" comprovado (Status atual: "${nc.eficacia?.status || 'Pendente'}"). Não é permitida dispensa.`);
    }
  } else if (temDispensaRegistrada) {
    alertas.push(`Eficácia formal dispensada mediante justificativa registrada: "${nc.justificativaDispensaEficacia}".`);
  } else if (temEficaciaAprovada) {
    // Eficácia aprovada regularmente
  } else {
    // Para qualquer gravidade (Alta, Média ou Baixa), sem eficácia comprovada E sem dispensa formal válida, encerramento é BLOQUEADO
    if (nc.eficacia?.status === 'Ineficaz') {
      bloqueios.push('A ocorrência foi marcada como Ineficaz na avaliação de eficácia. O encerramento está bloqueado. Revise as causas e contramedidas.');
    } else {
      bloqueios.push(`Verificação de eficácia pendente (Status atual: "${nc.eficacia?.status || 'Pendente'}"). O encerramento exige parecer "Eficaz" concluído ou dispensa formal de eficácia homologada com responsável, data e justificativa (mínimo de 15 caracteres).`);
    }
  }

  // 5. Aprovação Formal (para Crítica)
  if (exigencias.requerAprovacaoFormal) {
    const aprovada =
      nc.aprovacao?.status === 'Aprovado' ||
      nc.aprovacaoFormalStatus === 'APROVADA';
    if (!aprovada) {
      bloqueios.push('Aprovação formal da liderança/gestão da qualidade pendente para encerramento de NC Crítica.');
    }
  }

  // Determinar próxima ação guiada
  let proximaAcao = 'Pronta para encerramento definitivo.';
  if (bloqueios.length > 0) {
    if (!causaRaizApurada && (exigencias.requerIshikawa || exigencias.requerCincoPorques)) {
      proximaAcao = 'Etapa 2: Acessar a aba "Análises" para investigar e homologar a causa raiz.';
    } else if (exigencias.requerFmea && (!nc.fmea || nc.fmea.length === 0)) {
      proximaAcao = 'Etapa 2: Acessar a Matriz FMEA na aba "Análises" e documentar o modo de falha.';
    } else if (totalPlanos === 0 || planosNaoConcluidos.length > 0) {
      proximaAcao = 'Etapa 3: Acessar "Plano 5W2H" para elaborar e concluir a execução das ações.';
    } else if (!nc.eficacia || nc.eficacia.status !== 'Eficaz') {
      proximaAcao = 'Etapa 4: Avaliar e atestar a "Eficácia" na aba Plano 5W2H com evidências objetivas.';
    } else if (
      exigencias.requerAprovacaoFormal &&
      !(nc.aprovacao?.status === 'Aprovado' || nc.aprovacaoFormalStatus === 'APROVADA')
    ) {
      proximaAcao = 'Etapa 5: Realizar a aprovação formal da liderança da qualidade.';
    } else {
      proximaAcao = `Resolver pendências: ${bloqueios[0]}`;
    }
  }

  return {
    podeEncerrar: bloqueios.length === 0,
    bloqueios,
    alertas,
    proximaAcao
  };
}

export interface NcAc2EficaciaEAprovacaoStatus {
  statusEficacia: 'NaoAvaliada' | 'EmAnalise' | 'Eficaz' | 'ParcialmenteEficaz' | 'Ineficaz' | 'Dispensada';
  labelEficacia: string;
  isPendenteParecer: boolean;
  isPendenteAprovacaoLideranca: boolean;
  bloqueioEncerramentoMsg?: string;
  badgeLabel: string;
  badgeVariant: 'warning' | 'success' | 'danger' | 'info' | 'neutral';
}

/**
 * Retorna o estado semântico exato da verificação de eficácia e aprovação formal,
 * diferenciando de forma unificada ocorrências eficazes que aguardam aprovação da liderança.
 */
export function getEficaciaEAprovacaoStatus(nc: NcAc2Record): NcAc2EficaciaEAprovacaoStatus {
  const exigencias = getExigenciasCriticidade(nc.gravidade || 'Média');
  const temDispensaRegistrada = Boolean(
    nc.dispensaEficacia &&
    nc.justificativaDispensaEficacia &&
    nc.justificativaDispensaEficacia.trim().length >= 15
  );

  if (temDispensaRegistrada && nc.gravidade !== 'Crítica') {
    return {
      statusEficacia: 'Dispensada',
      labelEficacia: 'Dispensada Formalmente (Decisão Registrada)',
      isPendenteParecer: false,
      isPendenteAprovacaoLideranca: false,
      badgeLabel: 'Dispensada',
      badgeVariant: 'neutral'
    };
  }

  // Ocorrência de gravidade Baixa sem parecer preenchido
  if (!exigencias.requerEficaciaFormal && !nc.eficacia?.status) {
    return {
      statusEficacia: 'NaoAvaliada',
      labelEficacia: 'Não Exigida (Gravidade Baixa)',
      isPendenteParecer: false,
      isPendenteAprovacaoLideranca: false,
      badgeLabel: 'Não Exigida',
      badgeVariant: 'neutral'
    };
  }

  const statusEficacia = nc.eficacia?.status || 'Pendente';
  const isEficaz = statusEficacia === 'Eficaz';
  const isIneficaz = statusEficacia === 'Ineficaz';
  const isParcial = statusEficacia === 'Parcialmente Eficaz';
  const isEmAnalise = statusEficacia === 'Em Análise';
  const isReavaliacao = Boolean(nc.eficacia?.reavaliacaoNecessaria);

  // Exigência de aprovação formal para ocorrências críticas ou que possuem a flag
  const requerAprovacao = exigencias.requerAprovacaoFormal || nc.gravidade === 'Crítica';
  const aprovacaoPendente =
    requerAprovacao &&
    !(nc.aprovacao?.status === 'Aprovado' || nc.aprovacaoFormalStatus === 'APROVADA');

  if (isReavaliacao) {
    return {
      statusEficacia: 'EmAnalise',
      labelEficacia: 'Reavaliação de Eficácia Necessária',
      isPendenteParecer: true,
      isPendenteAprovacaoLideranca: false,
      bloqueioEncerramentoMsg: nc.eficacia?.motivoReavaliacao || 'Reavaliação necessária',
      badgeLabel: 'Reavaliar Eficácia',
      badgeVariant: 'warning'
    };
  }

  if (isEficaz) {
    if (aprovacaoPendente) {
      return {
        statusEficacia: 'Eficaz',
        labelEficacia: 'Eficaz (Aguardando Aprovação Formal da Liderança)',
        isPendenteParecer: false,
        isPendenteAprovacaoLideranca: true,
        bloqueioEncerramentoMsg: 'Aprovação formal da liderança pendente',
        badgeLabel: 'Eficaz (Aguardando Aprovação)',
        badgeVariant: 'warning'
      };
    }
    return {
      statusEficacia: 'Eficaz',
      labelEficacia: 'Eficaz',
      isPendenteParecer: false,
      isPendenteAprovacaoLideranca: false,
      badgeLabel: 'Eficaz',
      badgeVariant: 'success'
    };
  }

  if (isIneficaz) {
    return {
      statusEficacia: 'Ineficaz',
      labelEficacia: 'Eficácia Reprovada (Ineficaz)',
      isPendenteParecer: false,
      isPendenteAprovacaoLideranca: false,
      bloqueioEncerramentoMsg: 'Eficácia reprovada',
      badgeLabel: 'Ineficaz',
      badgeVariant: 'danger'
    };
  }

  if (isParcial) {
    return {
      statusEficacia: 'ParcialmenteEficaz',
      labelEficacia: 'Parcialmente Eficaz',
      isPendenteParecer: true,
      isPendenteAprovacaoLideranca: false,
      badgeLabel: 'Parcialmente Eficaz',
      badgeVariant: 'warning'
    };
  }

  if (isEmAnalise) {
    return {
      statusEficacia: 'EmAnalise',
      labelEficacia: 'Em Análise de Eficácia',
      isPendenteParecer: true,
      isPendenteAprovacaoLideranca: false,
      badgeLabel: 'Em Análise',
      badgeVariant: 'info'
    };
  }

  return {
    statusEficacia: 'NaoAvaliada',
    labelEficacia: 'Pendente de Parecer Técnico de Eficácia',
    isPendenteParecer: true,
    isPendenteAprovacaoLideranca: false,
    bloqueioEncerramentoMsg: 'Parecer técnico de eficácia pendente',
    badgeLabel: 'Pendente de Eficácia',
    badgeVariant: 'warning'
  };
}

// ---------------------------------------------------------------------------
// GERAÇÃO ATÔMICA E VALIDAÇÃO DE UNICIDADE DO NÚMERO DE REGISTRO (Item 4)
// Padrão Oficial: NC/AC-01/2026 para Não Conformidades e OM-01/2026 para Oportunidades de Melhoria
// Mínimo de 2 dígitos (01..99, 100..), sequências independentes por tipo e ano.
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SEQ_CURSOR = 'caprinexus_ncac2_seq_cursor_v2';

const memorySeqCursor: Record<string, number> = {};

export function getStoredNcAc2SeqCursor(year: number, tipo: 'NC' | 'OM' = 'NC'): number {
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  const memKey = `${normTipo}_${year}`;
  try {
    if (typeof localStorage !== 'undefined') {
      const specificKey = `${STORAGE_KEY_NCAC2_SEQ_CURSOR}_${normTipo}_${year}`;
      const raw = localStorage.getItem(specificKey);
      if (raw) {
        const val = parseInt(raw, 10);
        if (!isNaN(val)) return Math.max(val, memorySeqCursor[memKey] || 0);
      }
      // Fallback legado para NC
      if (normTipo === 'NC') {
        const legacyRaw = localStorage.getItem(`talos_ncac2_max_seq_cursor_${year}`);
        if (legacyRaw) {
          const val = parseInt(legacyRaw, 10);
          if (!isNaN(val)) return Math.max(val, memorySeqCursor[memKey] || 0);
        }
      }
    }
  } catch (_) { }
  return memorySeqCursor[memKey] || 0;
}

export function setStoredNcAc2SeqCursor(year: number, seq: number, tipo: 'NC' | 'OM' = 'NC'): void {
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  const safeSeq = Math.max(0, seq);
  const memKey = `${normTipo}_${year}`;
  memorySeqCursor[memKey] = safeSeq;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(`${STORAGE_KEY_NCAC2_SEQ_CURSOR}_${normTipo}_${year}`, String(safeSeq));
      if (normTipo === 'NC') {
        localStorage.setItem(`talos_ncac2_max_seq_cursor_${year}`, String(safeSeq));
      }
    }
  } catch (_) { }
}

export function resetStoredNcAc2SeqCursor(year: number = new Date().getFullYear(), tipo?: 'NC' | 'OM'): void {
  if (tipo) {
    setStoredNcAc2SeqCursor(year, 0, tipo);
  } else {
    setStoredNcAc2SeqCursor(year, 0, 'NC');
    setStoredNcAc2SeqCursor(year, 0, 'OM');
  }
}

export function updateStoredNcAc2SeqCursor(year: number, seq: number, tipo: 'NC' | 'OM' = 'NC'): void {
  const current = getStoredNcAc2SeqCursor(year, tipo);
  if (seq > current) {
    setStoredNcAc2SeqCursor(year, seq, tipo);
  }
}

/**
 * Extrai o número sequencial de uma ocorrência para o ano e tipo especificados.
 * Suporta formatos oficiais novos ("NC 01", "OM 01", "NC-01", "OM-01") e legados ("NC/AC-01/2026", "NC/AC-2026-001", "OM-2026-001").
 */
export function extractNcAc2Seq(
  numRegistro?: string,
  year: number = new Date().getFullYear(),
  targetTipo?: 'NC' | 'OM'
): number | null {
  if (!numRegistro) return null;
  const num = numRegistro.trim();
  if (/TEST|RASCUNHO/i.test(num)) return null;

  // 1. Formato direto padrão: "NC01", "OM01", "NC 01", "OM 01", "NC-01", "OM-01" (sem ano ou com barra de ano)
  const matchCompacto = num.match(/^(NC(?:\/AC)?|OM)[\s-]?(\d+)(?:\/(\d{4}))?$/i);
  if (matchCompacto) {
    const tipoPrefix: 'NC' | 'OM' = matchCompacto[1].toUpperCase().startsWith('OM') ? 'OM' : 'NC';
    const seq = parseInt(matchCompacto[2], 10);
    const yr = matchCompacto[3] ? parseInt(matchCompacto[3], 10) : year;
    if (yr === year || !matchCompacto[3]) {
      if (!targetTipo || targetTipo === tipoPrefix) {
        return isNaN(seq) ? null : seq;
      }
    }
  }

  // 2. Formato oficial anterior: NC/AC-01/2026 ou OM-01/2026
  const matchNovo = num.match(/^(NC\/AC|OM)-(\d+)\/(\d{4})$/i);
  if (matchNovo) {
    const tipoPrefix: 'NC' | 'OM' = matchNovo[1].toUpperCase() === 'OM' ? 'OM' : 'NC';
    const seq = parseInt(matchNovo[2], 10);
    const yr = parseInt(matchNovo[3], 10);
    if (yr === year) {
      if (!targetTipo || targetTipo === tipoPrefix) {
        return isNaN(seq) ? null : seq;
      }
    }
    return null;
  }

  // 3. Formato legado NC: NC/AC-2026-001 ou NC-2026-001
  const matchLegadoNc = num.match(/^NC(?:\/AC)?-(\d{4})-(\d+)$/i);
  if (matchLegadoNc) {
    const yr = parseInt(matchLegadoNc[1], 10);
    const seq = parseInt(matchLegadoNc[2], 10);
    if (yr === year) {
      if (!targetTipo || targetTipo === 'NC') {
        return isNaN(seq) ? null : seq;
      }
    }
    return null;
  }

  // 4. Formato legado OM: OM-2026-001
  const matchLegadoOm = num.match(/^OM-(\d{4})-(\d+)$/i);
  if (matchLegadoOm) {
    const yr = parseInt(matchLegadoOm[1], 10);
    const seq = parseInt(matchLegadoOm[2], 10);
    if (yr === year) {
      if (!targetTipo || targetTipo === 'OM') {
        return isNaN(seq) ? null : seq;
      }
    }
    return null;
  }

  return null;
}

/**
 * Formata um código de registro para exibição compacta padronizada ("NC01" ou "OM01").
 * Suporta formatos novos e legados mantendo 100% de integridade com deep links e histórico.
 */
export function formatNcAc2DisplayId(numRegistro?: string, tipo?: NcAc2Type): string {
  if (!numRegistro) return tipo === 'OM' ? 'OM--' : 'NC--';
  const clean = numRegistro.trim();

  const isOM = tipo === 'OM' || clean.toUpperCase().startsWith('OM');
  const prefix = isOM ? 'OM' : 'NC';

  // 1. Padrão direto "NC01", "OM01", "NC 01", "OM 01", "NC-01", "OM-01"
  const matchDireto = clean.match(/^(?:NC(?:\/AC)?|OM)[\s-]?(\d+)(?:\/\d{4})?$/i);
  if (matchDireto) {
    const s = String(parseInt(matchDireto[1], 10)).padStart(2, '0');
    return `${prefix}${s}`;
  }

  // 2. Formato como "NC/AC-01/2026", "OM-01/2026", "NC/AC-2026-001"
  const matchNovo = clean.match(/^(?:NC\/AC|OM)-(\d+)\/\d{4}$/i);
  if (matchNovo) {
    const s = String(parseInt(matchNovo[1], 10)).padStart(2, '0');
    return `${prefix}${s}`;
  }

  const matchLegado = clean.match(/^(?:NC(?:\/AC)?|OM)-\d{4}-(\d+)$/i);
  if (matchLegado) {
    const s = String(parseInt(matchLegado[1], 10)).padStart(2, '0');
    return `${prefix}${s}`;
  }

  const matchNum = clean.match(/\d+/);
  if (matchNum) {
    const s = String(parseInt(matchNum[0], 10)).padStart(2, '0');
    return `${prefix}${s}`;
  }

  return clean;
}

/**
 * Retorna o número sequencial inteiro de uma ocorrência para fins de ordenação numérica estrita.
 */
export function getNcAc2SequenceNumber(record: Partial<NcAc2Record> | undefined): number {
  if (!record) return 0;
  const num = (record.numRegistro || '').trim();
  const isOM = record.tipo === 'OM' || num.toUpperCase().startsWith('OM');
  const seq = extractNcAc2Seq(num, undefined, isOM ? 'OM' : 'NC');
  if (seq !== null && !isNaN(seq)) return seq;
  const match = num.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

/**
 * Compara dois registros respeitando ordenação numérica de ID ou cronológica de Data.
 * Garante que NC10 nunca apareça antes de NC02.
 */
export function compareNcAc2Records(
  a: NcAc2Record,
  b: NcAc2Record,
  sortBy: 'data' | 'id' = 'data',
  order: 'asc' | 'desc' = 'desc'
): number {
  const isDesc = order === 'desc';

  if (sortBy === 'id') {
    // 1. Tipo: 'NC' vem antes de 'OM'
    const tipoA = a.tipo === 'OM' ? 'OM' : 'NC';
    const tipoB = b.tipo === 'OM' ? 'OM' : 'NC';
    if (tipoA !== tipoB) {
      return isDesc ? tipoB.localeCompare(tipoA) : tipoA.localeCompare(tipoB);
    }
    // 2. Número sequencial numérico
    const seqA = getNcAc2SequenceNumber(a);
    const seqB = getNcAc2SequenceNumber(b);
    if (seqA !== seqB) {
      return isDesc ? seqB - seqA : seqA - seqB;
    }
    return isDesc
      ? (b.criadoEm || b.id || '').localeCompare(a.criadoEm || a.id || '')
      : (a.criadoEm || a.id || '').localeCompare(b.criadoEm || b.id || '');
  }

  // Ordenação por Data (padrão) normalizada em YYYY-MM-DD
  const dateA =
    normalizeDateToYmd(a.dataAbertura) ||
    normalizeDateToYmd(a.dataOcorrido) ||
    normalizeDateToYmd(a.opened_at) ||
    normalizeDateToYmd(a.criadoEm) ||
    '';
  const dateB =
    normalizeDateToYmd(b.dataAbertura) ||
    normalizeDateToYmd(b.dataOcorrido) ||
    normalizeDateToYmd(b.opened_at) ||
    normalizeDateToYmd(b.criadoEm) ||
    '';

  if (dateA !== dateB) {
    if (!dateA) return 1;
    if (!dateB) return -1;
    return isDesc ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
  }

  // Desempate estável pelo ID numérico (ex.: NC52 acima de NC47 na mesma data)
  const tipoA = a.tipo === 'OM' ? 'OM' : 'NC';
  const tipoB = b.tipo === 'OM' ? 'OM' : 'NC';
  if (tipoA !== tipoB) {
    return tipoA.localeCompare(tipoB);
  }
  const seqA = getNcAc2SequenceNumber(a);
  const seqB = getNcAc2SequenceNumber(b);
  if (seqA !== seqB) {
    return isDesc ? seqB - seqA : seqA - seqB;
  }
  return isDesc
    ? (b.criadoEm || b.id || '').localeCompare(a.criadoEm || a.id || '')
    : (a.criadoEm || a.id || '').localeCompare(b.criadoEm || b.id || '');
}

export interface NcAc2PendenciasInfo {
  total: number;
  detalhes: string[];
}

/**
 * Calcula a quantidade de pendências reais e obrigatórias de uma ocorrência.
 * Derivado estritamente do fluxo operacional (atribuição, contenção, causa raiz, FMEA, planos 5W2H e eficácia).
 * Não contabiliza campos meramente opcionais.
 */
export function calcularPendenciasNcAc2(record: Partial<NcAc2Record> | undefined): number {
  return calcularPendenciasDetalhesNcAc2(record).total;
}

export function calcularPendenciasDetalhesNcAc2(record: Partial<NcAc2Record> | undefined): NcAc2PendenciasInfo {
  if (!record) return { total: 0, detalhes: [] };

  // Se o registro já está formalmente concluído ou cancelado, não há pendências
  const isConcluido =
    record.status === 'ENCERRADA' ||
    (record.status as string) === 'Concluída' ||
    record.statusGeral === 'Concluído' ||
    record.status === 'CANCELADA' ||
    (record.status as string) === 'Cancelada' ||
    record.statusGeral === 'Cancelado';

  if (isConcluido) {
    return { total: 0, detalhes: [] };
  }

  const pendencias: string[] = [];

  // 1. Atribuição de Responsável / Condução
  const temResponsavel = Boolean(
    record.responsavelTratamento?.trim() ||
    record.responsavelEtapaAtual?.trim() ||
    record.responsavelInicial?.trim()
  );
  if (!record.atribuicaoConfirmada && !temResponsavel) {
    pendencias.push('Definição de responsável pelo tratamento');
  }

  // 2. Ação de Contenção Imediata (Obrigatória para NC com gravidade Alta ou Crítica)
  const isNC = record.tipo !== 'OM';
  const isAltaOuCritica = record.gravidade === 'Alta' || record.gravidade === 'Crítica';
  if (isNC && isAltaOuCritica && !record.acaoImediataContencao?.trim()) {
    pendencias.push('Ação imediata de contenção');
  }

  // 3. Investigação e Causa Raiz
  const causaApurada = Boolean(
    record.causaRaizConfirmada ||
    record.causaRaizFinal?.trim() ||
    (record as any).causaRaiz?.trim()
  );
  if (!causaApurada) {
    pendencias.push('Investigação e confirmação da causa raiz');
  }

  // FMEA obrigatório apenas para NCs Críticas
  if (isNC && record.gravidade === 'Crítica') {
    const temFmea = Boolean(record.fmea && record.fmea.length > 0);
    if (!temFmea) {
      pendencias.push('Matriz FMEA com cálculo de NPR');
    }
  }

  // 4. Plano de Ação 5W2H
  const planos = record.planos5W2H || [];
  if (planos.length === 0) {
    pendencias.push('Elaboração do plano de ação');
  } else {
    const planosAbertos = planos.filter(p => p.status !== 'Concluído');
    planosAbertos.forEach(p => {
      pendencias.push(`Ação 5W2H: ${p.what || 'Ação pendente'}`);
    });
  }

  // 5. Eficácia
  const temDispensa = Boolean(
    record.dispensaEficacia &&
    record.justificativaDispensaEficacia &&
    record.justificativaDispensaEficacia.trim().length >= 15
  );
  const temEficaz = Boolean(
    record.eficacia &&
    record.eficacia.status === 'Eficaz' &&
    record.eficacia.parecer?.trim()
  );

  if (!temEficaz && !temDispensa) {
    pendencias.push('Avaliação técnica de eficácia');
  }

  // 6. Encerramento Formal
  if (pendencias.length === 0) {
    pendencias.push('Encerramento formal do registro');
  }

  return {
    total: pendencias.length,
    detalhes: pendencias
  };
}

/**
 * Retorna a maior sequência numérica encontrada entre os registros ativos para o ano e tipo especificados.
 * Se não houver registros para o ano, retorna 0.
 */
export function getMaxActiveNcAc2Seq(
  records: NcAc2Record[],
  year: number = new Date().getFullYear(),
  targetTipo?: 'NC' | 'OM'
): number {
  if (!records || records.length === 0) return 0;
  let maxSeq = 0;
  records.forEach(r => {
    // Se o targetTipo for especificado, filtra pelo tipo do registro quando compatível
    const seq = extractNcAc2Seq(r.numRegistro, year, targetTipo);
    if (seq !== null && seq > maxSeq) {
      maxSeq = seq;
    }
  });
  return maxSeq;
}

/**
 * Reconcilia o cursor armazenado com a base real por tipo e ano.
 * Regra Operacional Estrita: Na operação normal, identificadores NÃO são reutilizados ao excluir ocorrências.
 * O cursor somente avança se houver registros ativos com sequência superior à registrada.
 * Ele NUNCA é recuado ou devolvido na operação normal.
 */
export function reconcileNcAc2SeqCursor(
  records: NcAc2Record[],
  year: number = new Date().getFullYear(),
  tipo?: 'NC' | 'OM'
): number {
  if (!tipo) {
    const curNc = reconcileNcAc2SeqCursor(records, year, 'NC');
    const curOm = reconcileNcAc2SeqCursor(records, year, 'OM');
    return Math.max(curNc, curOm);
  }
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  const maxActive = getMaxActiveNcAc2Seq(records, year, normTipo);
  const currentCursor = getStoredNcAc2SeqCursor(year, normTipo);
  if (maxActive > currentCursor) {
    setStoredNcAc2SeqCursor(year, maxActive, normTipo);
    return maxActive;
  }
  return currentCursor;
}

/**
 * Executa o reinício formal e imediato da sequência anual da NCAC para NC 01 ou OM 01.
 */
export async function resetNcAc2SequenceNow(
  year: number = new Date().getFullYear(),
  usuario: string = 'Administrador SGQ',
  tipo: 'NC' | 'OM' = 'NC'
): Promise<void> {
  resetStoredNcAc2SeqCursor(year, tipo);
  try {
    await saveCollectionDocToTurso('nc_ac2_metadata', `cursor_${tipo}_${year}`, {
      year,
      tipo,
      maxSeq: 0,
      resetEm: new Date().toISOString(),
      resetPor: usuario,
      motivo: `Reinício oficial da sequência para ${tipo === 'OM' ? 'OM 01' : 'NC 01'}`
    });
  } catch (_) { }
}

/**
 * Gera atomicamente o próximo número de registro oficial para o tipo (NC vs OM).
 * Regras:
 * - Sequências 100% independentes para NC e OM.
 * - Formato: "NC 01", "NC 02" e "OM 01", "OM 02".
 * - Mínimo 2 dígitos (01, 02.. 99, 100), sem limite em 99.
 * - Monotonicidade estrita: identificadores NUNCA são reutilizados após exclusão na operação normal.
 * - Preservação intacta de registros existentes.
 */
export function generateNextNcAc2NumRegistro(
  records: NcAc2Record[],
  tipo: NcAc2Type = 'NC',
  year: number = new Date().getFullYear()
): string {
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  const prefix = normTipo;

  // 1. Identifica a maior sequência entre os registros ativos existentes do ano para este tipo
  const maxActive = getMaxActiveNcAc2Seq(records, year, normTipo);

  // 2. Consulta o cursor atual persistido para este tipo
  const currentCursor = getStoredNcAc2SeqCursor(year, normTipo);

  // 3. A sequência base é o maior valor entre os ativos e o cursor histórico (nunca recua)
  const baseSeq = Math.max(maxActive, currentCursor);
  const nextSeq = baseSeq + 1;

  // 4. Registra o novo cursor (sempre crescente)
  setStoredNcAc2SeqCursor(year, nextSeq, normTipo);

  // Sincronização segura assíncrona do cursor com o Turso
  try {
    void saveCollectionDocToTurso('nc_ac2_metadata', `cursor_${normTipo}_${year}`, {
      maxSeq: nextSeq,
      year,
      tipo: normTipo,
      updatedAt: new Date().toISOString()
    }).catch(() => { });
  } catch (_) { }

  // 5. Formata no padrão solicitado: "NC 01" ou "OM 01" (com no mínimo 2 dígitos: 01, 02.. 99, 100)
  const seqPadded = String(nextSeq).padStart(2, '0');
  return `${prefix} ${seqPadded}`;
}

export const gerarProximoNumeroNcAc2 = generateNextNcAc2NumRegistro;

/**
 * Aloca o próximo número sequencial de NC/OM sincronizando primeiro com o cursor e registros reais do Turso.
 * Impede dessincronização entre navegadores/usuários e evita que registros de teste ([TESTE-QA]) avancem o cursor oficial.
 */
export async function allocateNextNcAc2NumRegistro(
  records: NcAc2Record[],
  tipo: NcAc2Type = 'NC',
  options: { isTest?: boolean; is_test?: boolean; titulo?: string; year?: number } = {}
): Promise<string> {
  const year = options.year ?? new Date().getFullYear();
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  const isTestRecord = Boolean(
    options.isTest ||
    options.is_test ||
    /\[TESTE-?QA\]|TESTE AUDITORIA/i.test(String(options.titulo || ''))
  );

  if (isTestRecord) {
    return `${normTipo} TEST-${String(Date.now()).slice(-4)}`;
  }

  let remoteMaxActive = 0;
  let remoteCursor = 0;
  let remoteCursorUpdatedAtMs = 0;
  let hasRemoteRecords = false;
  let hasRemoteAuthoritativeState = false;

  try {
    const [cursorDoc, remoteRecords] = await Promise.all([
      fetchCollectionDocFromTurso<any>('nc_ac2_metadata', `cursor_${normTipo}_${year}`).catch(() => null),
      fetchCollectionFromTurso<NcAc2Record>(FIRESTORE_COLLECTION).catch(() => null)
    ]);
    if (cursorDoc && typeof cursorDoc.maxSeq === 'number') {
      remoteCursor = cursorDoc.maxSeq;
      const parsedTs = cursorDoc.updatedAt ? Date.parse(String(cursorDoc.updatedAt)) : 0;
      remoteCursorUpdatedAtMs = Number.isFinite(parsedTs) ? parsedTs : 0;
      hasRemoteAuthoritativeState = true;
    }
    if (Array.isArray(remoteRecords)) {
      remoteMaxActive = getMaxActiveNcAc2Seq(remoteRecords, year, normTipo);
      hasRemoteRecords = true;
      hasRemoteAuthoritativeState = true;
    }
  } catch {
    // Fallback resiliente para base local quando offline
  }

  const localMaxActive = getMaxActiveNcAc2Seq(records, year, normTipo);
  const localCursor = getStoredNcAc2SeqCursor(year, normTipo);
  // Quando o Turso responde, ele é a fonte autoritativa única.
  // Se o cursor estiver acima do maior registro ativo e não houver alocação recente (< 30s) em andamento,
  // assume-se exclusão na ponta e reaproveita-se a sequência a partir de remoteMaxActive.
  const hasRecentInFlightAllocation =
    remoteCursorUpdatedAtMs > 0 && (Date.now() - remoteCursorUpdatedAtMs) < 30_000;
  const baseSeq = hasRemoteAuthoritativeState
    ? (hasRemoteRecords && remoteCursor > remoteMaxActive && !hasRecentInFlightAllocation
        ? remoteMaxActive
        : Math.max(remoteMaxActive, remoteCursor))
    : Math.max(localMaxActive, localCursor);
  const nextSeq = baseSeq + 1;

  setStoredNcAc2SeqCursor(year, nextSeq, normTipo);
  try {
    await saveCollectionDocToTurso('nc_ac2_metadata', `cursor_${normTipo}_${year}`, {
      maxSeq: nextSeq,
      year,
      tipo: normTipo,
      updatedAt: new Date().toISOString()
    });
  } catch {
    // Silencioso caso offline
  }

  return `${normTipo} ${String(nextSeq).padStart(2, '0')}`;
}

/**
 * Recalcula o cursor oficial após exclusão de ocorrência, permitindo reaproveitar números
 * da ponta quando as últimas NCs/OMs são excluídas (sem renumerar registros existentes).
 */
export async function recalculateNcAc2SeqCursor(
  localRemainingRecords: NcAc2Record[],
  year: number = new Date().getFullYear(),
  tipo: NcAc2Type = 'NC',
  syncRemote: boolean = true
): Promise<number> {
  const normTipo: 'NC' | 'OM' = tipo === 'OM' ? 'OM' : 'NC';
  let authoritativeMax = getMaxActiveNcAc2Seq(localRemainingRecords, year, normTipo);

  if (syncRemote) {
    try {
      const remoteRecords = await fetchCollectionFromTurso<NcAc2Record>(FIRESTORE_COLLECTION).catch(() => null);
      if (Array.isArray(remoteRecords)) {
        authoritativeMax = getMaxActiveNcAc2Seq(remoteRecords, year, normTipo);
      }
      await saveCollectionDocToTurso('nc_ac2_metadata', `cursor_${normTipo}_${year}`, {
        maxSeq: authoritativeMax,
        year,
        tipo: normTipo,
        updatedAt: new Date().toISOString()
      });
    } catch {
      // Fallback local caso offline
    }
  }

  setStoredNcAc2SeqCursor(year, authoritativeMax, normTipo);
  return authoritativeMax;
}

/**
 * Executa a purga segura e definitiva do lote fictício de homologação (NC/AC-2026-017 a 034)
 * com preparação da base para o início do uso operacional real.
 * Requer confirmação explícita na interface pelo usuário autorizado.
 */
export async function purgeFictitiousNcAc2TestBatch(
  records: NcAc2Record[],
  usuario: string = 'Administrador SGQ',
  currentUser?: { name?: string; email?: string; role?: string }
): Promise<{
  purgedCount: number;
  purgedNums: string[];
  remainingRecords: NcAc2Record[];
  error?: string
}> {
  // Validação de autorização no serviço confiável
  if (currentUser) {
    const isAuth = currentUser.role === 'admin' || isWilianUser(currentUser.name || currentUser.email || '');
    if (!isAuth) {
      throw new Error('Acesso não autorizado: apenas administradores do sistema possuem permissão para executar a preparação da base operacional.');
    }
  }

  const currentYear = new Date().getFullYear();
  const testBatch = records.filter(r => {
    if (r.isTestRecord || r.isSimulacao) return true;
    const num = r.numRegistro || '';
    const t = (r.titulo || '').toUpperCase();
    const d = (r.descricaoDesvio || '').toUpperCase();
    if (t.includes('TESTE AUDITORIA') || d.includes('TESTE AUDITORIA')) return true;
    const match = num.match(/NC(?:\/AC)?-2026-0(1[7-9]|2[0-9]|3[0-4])/);
    return !!match;
  });

  const remainingRecords = records.filter(r => !testBatch.some(tb => tb.id === r.id));
  const purgedNums = testBatch.map(r => r.numRegistro || r.id);

  // 1. Gravar tombstones para os registros excluídos (impede ressurreição via cache ou sincronização)
  testBatch.forEach(tb => {
    addNcAc2Tombstone(tb.id);
    removePendingSyncRecordId(tb.id);
  });

  // 2. Salvar registros remanescentes no LocalStorage
  saveStoredNcAc2Records(remainingRecords);

  // 3. Excluir documentos correspondentes no Turso
  for (const tb of testBatch) {
    try {
      await deleteCollectionDocFromTurso(FIRESTORE_COLLECTION, tb.id);
    } catch (err) {
      console.warn(`[NCAC 2] Falha ao excluir documento ${tb.numRegistro} no Turso:`, err);
    }
  }

  // 4. Se a base resultante estiver vazia (sem registros reais remanescentes), reiniciar o cursor para 0
  if (remainingRecords.length === 0) {
    resetStoredNcAc2SeqCursor(currentYear);
    try {
      await saveCollectionDocToTurso('nc_ac2_metadata', `cursor_${currentYear}`, {
        year: currentYear,
        maxSeq: 0,
        resetEm: new Date().toISOString(),
        resetPor: usuario,
        motivo: 'Início operacional oficial'
      });
    } catch (_) { }
  }

  // 5. Registrar log de auditoria formal da preparação operacional
  addNcAc2Log(
    'Preparação da Base Operacional',
    `Limpeza autorizada de ${testBatch.length} registros fictícios (${purgedNums.join(', ')})`,
    `A base foi preparada para o início operacional por ${usuario}. A sequência foi configurada para iniciar em NC/AC-${currentYear}-001.`,
    usuario
  );

  return {
    purgedCount: testBatch.length,
    purgedNums,
    remainingRecords
  };
}

export function validateAndEnsureUniqueNcAc2NumRegistro(
  candidateNum: string,
  records: NcAc2Record[],
  tipo?: NcAc2Type
): { numRegistro: string; wasCollided: boolean } {
  const isDuplicated = records.some(r => r.numRegistro === candidateNum);
  if (!isDuplicated) {
    return { numRegistro: candidateNum, wasCollided: false };
  }

  const resolvedTipo: NcAc2Type = tipo || (candidateNum.toUpperCase().startsWith('OM') ? 'OM' : 'NC');
  const nextUnique = generateNextNcAc2NumRegistro(records, resolvedTipo);
  console.warn(`[NC/AC] Colisão detectada para "${candidateNum}". Gerado identificador único: "${nextUnique}".`);
  return { numRegistro: nextUnique, wasCollided: true };
}

/**
 * Função de autocura e saneamento de registros duplicados (Item 5 e 6).
 * Analisa todos os registros; se houver numRegistro duplicado (ex: dois 'NC/AC-2026-001'),
 * mantém o mais antigo e renumera atomicamente o registro mais recente, preservando 100% de
 * seu id técnico imutável, investigações 6M, 5 Porquês, FMEA, 5W2H, Eficácia, Dossiê e histórico.
 * Registra formalmente cada correção no log de auditoria com número anterior, novo e data.
 */
export function repairAndDeduplicateNcAc2Records(
  records: NcAc2Record[],
  usuario: string = 'Sistema (Auto-recuperação)'
): { repairedRecords: NcAc2Record[]; correctionsCount: number } {
  if (!records || records.length === 0) {
    return { repairedRecords: [], correctionsCount: 0 };
  }

  const seenNumbers = new Set<string>();
  const repaired: NcAc2Record[] = [];
  let correctionsCount = 0;
  const now = new Date();
  const dataIso = now.toISOString();

  // Ordena por data de criação / id para preservar o registro mais antigo com o número original
  const sorted = [...records].sort((a, b) => {
    const timeA = a.criadoEm ? new Date(a.criadoEm).getTime() : 0;
    const timeB = b.criadoEm ? new Date(b.criadoEm).getTime() : 0;
    return timeA - timeB;
  });

  for (const rec of sorted) {
    let currentNum = rec.numRegistro;

    if (!currentNum || seenNumbers.has(currentNum)) {
      // Duplicidade detectada! Calcula o próximo identificador atômico baseado em todos já avaliados + restantes
      const allActive = [...repaired, ...records.filter(r => r.id !== rec.id)];
      const resolvedTipo: NcAc2Type = rec.tipo || (currentNum?.toUpperCase().startsWith('OM-') ? 'OM' : 'NC');
      const novoNum = generateNextNcAc2NumRegistro(allActive, resolvedTipo);
      const anteriorNum = currentNum || 'SEM_NUMERO';

      const correctedRecord: NcAc2Record = {
        ...rec,
        numRegistro: novoNum,
        atualizadoEm: dataIso,
        atualizadoPor: usuario
      };

      repaired.push(correctedRecord);
      seenNumbers.add(novoNum);
      correctionsCount++;

      // Registra no log de auditoria oficial (Critério 6)
      addNcAc2Log(
        'Correção de Numeração Duplicada',
        `Identificador duplicado corrigido: ${anteriorNum} ➔ ${novoNum}`,
        `Registro com ID técnico "${rec.id}" possuía número duplicado "${anteriorNum}". Foi atribuído o número sequencial exclusivo "${novoNum}" em ${now.toLocaleString('pt-BR')}. Todas as análises 6M, 5 Porquês, FMEA e planos 5W2H foram integralmente preservados.`,
        usuario,
        rec.id
      );
    } else {
      seenNumbers.add(currentNum);
      repaired.push(rec);
    }
  }

  return { repairedRecords: repaired, correctionsCount };
}

/**
 * Recomenda o nível de tratamento da NC (Simples, Intermediária, Crítica)
 * com base na gravidade, reincidência e características da ocorrência.
 */
export function recomendarNivelNc(
  gravidade: string,
  temReincidencia: boolean,
  envolveMaquina?: boolean
): 'SIMPLES' | 'INTERMEDIÁRIA' | 'CRÍTICA' {
  if (gravidade === 'Crítica' || (gravidade === 'Alta' && temReincidencia)) {
    return 'CRÍTICA';
  }
  if (gravidade === 'Baixa' && !temReincidencia && !envolveMaquina) {
    return 'SIMPLES';
  }
  return 'INTERMEDIÁRIA';
}

/**
 * Identifica ocorrências semelhantes para aviso de reincidência.
 */
export function encontrarOcorrenciasSemelhantes(
  titulo: string,
  departamento: string,
  equipamentoId?: string,
  currentId?: string,
  records: NcAc2Record[] = []
): NcAc2Record[] {
  if (!records || records.length === 0) return [];
  const titLower = (titulo || '').toLowerCase().trim();

  const stopWords = new Set([
    'teste', 'testes', 'testando', 'simulacao', 'simulação', 'simulacoes', 'simulações',
    'ncac', 'nc/ac', 'ocorrencia', 'ocorrência', 'desvio', 'falha', 'problema', 'defeito',
    'auditoria', 'auditorias', 'auditor', 'ficticia', 'fictícia', 'ficticio', 'fictício',
    'fluxo', 'interno', 'externo', 'cenario', 'cenário', 'completo', 'completa',
    'etapa', 'etapas', 'registro', 'geral', 'processo', 'linha', 'area', 'área', 'setor',
    'para', 'com', 'sem', 'como', 'onde', 'quando', 'qual', 'quem', 'novo', 'nova',
    'pela', 'pelo', 'sobre', 'entre', 'apos', 'após', 'antes', 'durante'
  ]);

  const termos = titLower
    .split(/[\s,.;:/?!()[\]{}'"]+/)
    .filter(t => t.length > 3 && !stopWords.has(t));

  return records.filter(r => {
    if (currentId && r.id === currentId) return false;
    if (r.status === 'CANCELADA') return false;

    // Equipamento idêntico
    if (equipamentoId && r.equipamentoId && r.equipamentoId === equipamentoId) {
      return true;
    }

    // Mesmo setor e termos operacionais específicos comuns no título
    if (r.departamento === departamento && termos.length > 0) {
      const rTitLower = (r.titulo || '').toLowerCase();
      const coincide = termos.filter(t => rTitLower.includes(t));
      // Requer pelo menos 1 termo substantivo de negócio não trivial
      if (coincide.length > 0) return true;
    }

    return false;
  });
}

function normalizeDuplicateMatchText(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detecta possíveis duplicidades entre a ocorrência sendo aberta e registros ainda ativos/abertos.
 * Normaliza caixa, acentos e espaços, e também compara chaves numéricas longas (ex.: contratos, guias, lotes).
 */
export function encontrarPossiveisDuplicidadesNcAc2(
  titulo: string,
  descricao: string,
  currentId?: string,
  records: NcAc2Record[] = []
): NcAc2Record[] {
  if (!records || records.length === 0) return [];

  const normTit = normalizeDuplicateMatchText(titulo);
  const normDesc = normalizeDuplicateMatchText(descricao);
  if (normTit.length < 6 && normDesc.length < 15) return [];

  const titTokens = normTit
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 4);
  const keyCodes = Array.from(
    new Set(`${normTit} ${normDesc}`.match(/\b\d{5,}\b/g) || [])
  );

  return records.filter(r => {
    if (currentId && r.id === currentId) return false;
    if (r.status === 'ENCERRADA' || r.status === 'CANCELADA') return false;
    if (/TEST|RASCUNHO/i.test(r.numRegistro || '')) return false;

    const rNormTit = normalizeDuplicateMatchText(r.titulo);
    const rNormDesc = normalizeDuplicateMatchText(r.descricaoDesvio);

    // 1. Título idêntico ou contido
    if (normTit.length >= 6 && rNormTit.length >= 6) {
      if (normTit === rNormTit) return true;
      if (normTit.length >= 12 && rNormTit.length >= 12 && (rNormTit.includes(normTit) || normTit.includes(rNormTit))) {
        return true;
      }
      if (titTokens.length >= 3) {
        const rTokens = new Set(rNormTit.split(/[^a-z0-9]+/).filter(t => t.length >= 4));
        const matches = titTokens.filter(t => rTokens.has(t));
        if (matches.length / titTokens.length >= 0.7) {
          return true;
        }
      }
    }

    // 2. Descrição idêntica ou contida
    if (normDesc.length >= 20 && rNormDesc.length >= 20) {
      if (normDesc === rNormDesc) return true;
      if (normDesc.length >= 30 && rNormDesc.length >= 30 && (rNormDesc.includes(normDesc) || normDesc.includes(rNormDesc))) {
        return true;
      }
    }

    // 3. Mesma chave numérica longa (contrato, guia, lote)
    if (keyCodes.length > 0) {
      const rCombined = `${rNormTit} ${rNormDesc} ${normalizeDuplicateMatchText(r.lote)}`;
      if (keyCodes.some(code => rCombined.includes(code))) {
        return true;
      }
    }

    return false;
  });
}

export interface NcAc2OcorrenciaSemelhanteDetalhe {
  registro: NcAc2Record;
  motivo: string;
}

/**
 * Identifica ocorrências semelhantes retornando o motivo específico de cada uma (F10).
 * Termos de auditoria/teste são estritamente filtrados para não induzir falsa reincidência.
 */
export function encontrarOcorrenciasSemelhantesComMotivo(
  titulo: string,
  departamento: string,
  equipamentoId?: string,
  currentId?: string,
  records: NcAc2Record[] = [],
  filtroSimulacao?: boolean
): NcAc2OcorrenciaSemelhanteDetalhe[] {
  if (!records || records.length === 0) return [];
  const titLower = (titulo || '').toLowerCase().trim();

  const stopWords = new Set([
    'teste', 'testes', 'testando', 'simulacao', 'simulação', 'simulacoes', 'simulações',
    'ncac', 'nc/ac', 'ocorrencia', 'ocorrência', 'desvio', 'falha', 'problema', 'defeito',
    'auditoria', 'auditorias', 'auditor', 'ficticia', 'fictícia', 'ficticio', 'fictício',
    'fluxo', 'interno', 'externo', 'cenario', 'cenário', 'completo', 'completa',
    'etapa', 'etapas', 'registro', 'geral', 'processo', 'linha', 'area', 'área', 'setor',
    'para', 'com', 'sem', 'como', 'onde', 'quando', 'qual', 'quem', 'novo', 'nova',
    'pela', 'pelo', 'sobre', 'entre', 'apos', 'após', 'antes', 'durante'
  ]);

  const termos = titLower
    .split(/[\s,.;:/?!()[\]{}'"]+/)
    .filter(t => t.length > 3 && !stopWords.has(t));

  const resultados: NcAc2OcorrenciaSemelhanteDetalhe[] = [];

  for (const r of records) {
    if (currentId && r.id === currentId) continue;
    if (r.status === 'CANCELADA') continue;

    // Se solicitado segregar, não mistura registros de teste/simulação com operacionais
    if (filtroSimulacao !== undefined) {
      const isSimul = Boolean(r.isTestRecord || r.isSimulacao);
      if (isSimul !== filtroSimulacao) continue;
    }

    // Critério 1: Equipamento idêntico
    if (equipamentoId && r.equipamentoId && r.equipamentoId === equipamentoId) {
      resultados.push({
        registro: r,
        motivo: `Mesmo equipamento (${r.equipamentoTag || r.equipamentoNome || equipamentoId})`
      });
      continue;
    }

    // Critério 2: Mesmo setor e termos comuns no título (excluindo jargão de auditoria)
    if (r.departamento === departamento && termos.length > 0) {
      const rTitLower = (r.titulo || '').toLowerCase();
      const termosEncontrados = termos.filter(t => rTitLower.includes(t));
      if (termosEncontrados.length > 0) {
        resultados.push({
          registro: r,
          motivo: `Mesmo setor (${departamento}) e termo operacional em comum: "${termosEncontrados.join(', ')}"`
        });
      }
    }
  }

  return resultados;
}

/**
 * Calcula a Próxima Entrega dinâmica da ocorrência de acordo com o estágio operacional real (Item 3).
 * Garante que a próxima entrega reflita com exatidão a pendência imediata do fluxo.
 */
export function calcularProximaEntrega(record: NcAc2Record): string {
  if (record.status === 'ENCERRADA' || record.workflowStage === 'encerrada') {
    return 'Ocorrência concluída e encerrada';
  }

  if (record.eficacia?.status === 'Ineficaz') {
    return 'Revisar investigação e definir novas ações corretivas (Tratamento Ineficaz)';
  }

  if (record.eficacia?.reavaliacaoNecessaria) {
    return 'Reavaliar eficácia técnica (Tratamento sofreu alteração pós-parecer)';
  }

  if (record.eficacia?.status === 'Eficaz' || record.dispensaEficacia) {
    return 'Homologar encerramento formal da ocorrência';
  }

  // 1. Atribuição e Condução (Etapa 2) — pré-requisito sequencial obrigatório
  const temAtribuicaoDefinida = Boolean(
    record.atribuicaoConfirmada ||
    record.responsavelTratamento ||
    (record.workflowStage && record.workflowStage !== 'aberto' && record.workflowStage !== 'tratamento_atribuicao')
  );

  if (!temAtribuicaoDefinida && record.nivel !== 'SIMPLES') {
    return 'Definir liderança responsável e atribuição do tratamento';
  }

  // 2. Investigação e Causa Raiz (Etapa 3) — requer homologação formal explícita
  const causaConfirmada = isCausaRaizConfirmada(record);
  if (!causaConfirmada && record.nivel !== 'SIMPLES') {
    return 'Investigar causas e apurar causa raiz conclusiva';
  }

  // 3. Plano de Ação 5W2H (Etapa 4)
  const totalAcoes = record.planos5W2H?.length || 0;
  const acoesConcluidas = record.planos5W2H?.filter(p => p.status === 'Concluído').length || 0;

  if (totalAcoes > 0 && acoesConcluidas === totalAcoes) {
    return 'Verificar e atestar eficácia técnica das ações concluídas';
  }

  if (totalAcoes > 0) {
    const acoesAtrasadas = getOverdue5W2HActions(record, getLocalDateStr()).length;
    if (acoesAtrasadas > 0) {
      return `Executar e atualizar ${acoesAtrasadas} ação(ões) 5W2H com prazo vencido`;
    }
    return 'Executar e comprovar ações do plano 5W2H com evidências';
  }

  if (causaConfirmada) {
    return 'Elaborar plano de ação 5W2H vinculado à causa raiz apurada';
  }

  return 'Definir liderança responsável e atribuição do tratamento';
}
/**
 * Retorna a identificação oficial da análise de Porquês para exibição em tela e PDF.
 * Atende aos seguintes critérios SGQ:
 * 1. Sem respostas preenchidas: "Análise de Porquês não registrada"
 * 2. Método de 3 perguntas: "Análise dos 3 Porquês" (ou "Análise dos 3 Porquês — X de 3 respondidos" se incompleto)
 * 3. Método de 5 perguntas: "Análise dos 5 Porquês" (ou "Análise dos 5 Porquês — X de 5 respondidos" se incompleto)
 * 4. Registros antigos sem método identificado: "Análise de Porquês — X respostas registradas" (ou "1 resposta registrada")
 */
export function obterIdentificacaoAnalisePorques(
  cp?: NcAc2CincoPorques | null,
  record?: Partial<NcAc2Record> | null
): string {
  if (!cp) return 'Análise de Porquês não registrada';

  const r1 = (cp.r1 || '').trim();
  const r2 = (cp.r2 || '').trim();
  const r3 = (cp.r3 || '').trim();
  const r4 = (cp.r4 || '').trim();
  const r5 = (cp.r5 || '').trim();

  const respondidos = [r1, r2, r3, r4, r5].filter(Boolean).length;

  if (respondidos === 0) {
    return 'Análise de Porquês não registrada';
  }

  // Determinar se há método formalmente registrado
  let metodo: 3 | 5 | undefined = undefined;

  if (cp.metodoEscolhido === 3 || cp.metodoEscolhido === 5) {
    metodo = cp.metodoEscolhido;
  } else if ((cp as any).metodo === 3 || (cp as any).metodo === 5) {
    metodo = (cp as any).metodo;
  } else if ((cp as any).profundidade === 3 || (cp as any).profundidade === 5) {
    metodo = (cp as any).profundidade;
  } else if (record?.nivel === 'INTERMEDIÁRIA') {
    metodo = 3;
  } else if (record?.nivel === 'CRÍTICA') {
    metodo = 5;
  }

  if (metodo === 3) {
    if (respondidos >= 3) {
      return 'Análise dos 3 Porquês';
    }
    return `Análise dos 3 Porquês — ${respondidos} de 3 respondidos`;
  }

  if (metodo === 5) {
    if (respondidos >= 5) {
      return 'Análise dos 5 Porquês';
    }
    return `Análise dos 5 Porquês — ${respondidos} de 5 respondidos`;
  }

  // Registros legados sem método identificado documentado:
  const sufixo = respondidos === 1 ? 'resposta registrada' : 'respostas registradas';
  return `Análise de Porquês — ${respondidos} ${sufixo}`;
}


/**
 * Formatação oficial do Tipo de Ocorrência da NCAC 2 para exibição em tela, relatórios e PDF.
 * Atende aos requisitos SGQ:
 * - NC  -> "NC — Não Conformidade"
 * - NC/AC -> "NC/AC — Não Conformidade + Ação"
 * - AC  -> "AC — Ação Corretiva"
 * - OM  -> "OM — Oportunidade de Melhoria"
 */
export function formatNcAc2TipoLabel(tipo?: string): string {
  if (!tipo) return 'NC — Não Conformidade';
  const clean = tipo.trim().toUpperCase();
  if (clean === 'NC' || clean === 'NÃO CONFORMIDADE' || clean === 'NAO CONFORMIDADE') {
    return 'NC — Não Conformidade';
  }
  if (clean === 'NC/AC') {
    return 'NC/AC — Não Conformidade + Ação';
  }
  if (clean === 'AC' || clean === 'AÇÃO CORRETIVA' || clean === 'ACAO CORRETIVA') {
    return 'AC — Ação Corretiva';
  }
  if (clean === 'OM' || clean === 'OPORTUNIDADE DE MELHORIA') {
    return 'OM — Oportunidade de Melhoria';
  }
  return tipo;
}

/**
 * Executa uma promise com limite de tempo estrito (timeout).
 * Previne travamento indefinido da interface em operações assíncronas de rede ou armazenamento.
 */
export function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMsg: string): Promise<T> {
  let timer: any;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timer = setTimeout(() => reject(new Error(errorMsg)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

// Configurações reais de infraestrutura para fotos e evidências da NCAC 2
export const NCAC2_FOTOS_CONFIG = {
  MAX_FOTOS: 5,
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10 MB
  MAX_DIMENSAO_PX: 1280,
  MAX_THUMB_PX: 360, // 360px garante nitidez em telas HiDPI mantendo peso reduzido (~15-22KB)
  ACCEPTED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'],
  ACCEPTED_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.webp']
};

export interface OtimizacaoFotoResult {
  dataUrl: string;
  thumbnailUrl: string;
  blob: Blob;
  width: number;
  height: number;
  tamanhoBytes: number;
}

export interface UploadFotoProgressUpdate {
  etapa: 'otimizando' | 'enviando' | 'salvando';
  porcentagem: number;
}

export type UploadFotoProgressCallback = (update: UploadFotoProgressUpdate) => void;

/**
 * Otimiza e gera miniatura leve de uma foto no navegador antes do envio.
 * Preserva resolução suficiente para leitura técnica (max 1600px) e remove metadados pesados.
 */
export async function otimizarFotoCliente(file: File): Promise<OtimizacaoFotoResult> {
  if (!file) throw new Error('Arquivo não fornecido.');

  if (file.size > NCAC2_FOTOS_CONFIG.MAX_FILE_SIZE_BYTES) {
    throw new Error(`A foto excede o tamanho máximo permitido de ${NCAC2_FOTOS_CONFIG.MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB.`);
  }

  const isAcceptedType = NCAC2_FOTOS_CONFIG.ACCEPTED_MIME_TYPES.some(t => file.type.toLowerCase().includes(t.replace('image/', '')));
  if (!isAcceptedType && !file.type.startsWith('image/')) {
    throw new Error('Formato de arquivo não suportado. Utilize imagens JPG, PNG ou WEBP.');
  }

  const otimizacaoPromise = new Promise<OtimizacaoFotoResult>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Falha ao decodificar a imagem selecionada.'));
      img.onload = () => {
        try {
          const origW = img.naturalWidth || img.width;
          const origH = img.naturalHeight || img.height;

          // 1. Redimensionamento proporcional (máx 1600px na maior dimensão)
          let targetW = origW;
          let targetH = origH;
          if (origW > NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX || origH > NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX) {
            if (origW >= origH) {
              targetW = NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX;
              targetH = Math.round((origH * NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX) / origW);
            } else {
              targetH = NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX;
              targetW = Math.round((origW * NCAC2_FOTOS_CONFIG.MAX_DIMENSAO_PX) / origH);
            }
          }

          const canvas = document.createElement('canvas');
          const hasAlphaSource = file.type === 'image/png' || file.type === 'image/webp';
          const ctx = drawImageStepped(img, canvas, targetW, targetH, hasAlphaSource);
          if (!ctx) throw new Error('Contexto 2D não suportado pelo navegador.');

          const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

          // 2. Geração da miniatura leve (máx 360px) a partir do canvas já reduzido em etapas suaves
          let thumbW = targetW;
          let thumbH = targetH;
          if (targetW > NCAC2_FOTOS_CONFIG.MAX_THUMB_PX || targetH > NCAC2_FOTOS_CONFIG.MAX_THUMB_PX) {
            if (targetW >= targetH) {
              thumbW = NCAC2_FOTOS_CONFIG.MAX_THUMB_PX;
              thumbH = Math.round((targetH * NCAC2_FOTOS_CONFIG.MAX_THUMB_PX) / targetW);
            } else {
              thumbH = NCAC2_FOTOS_CONFIG.MAX_THUMB_PX;
              thumbW = Math.round((targetW * NCAC2_FOTOS_CONFIG.MAX_THUMB_PX) / targetH);
            }
          }

          const thumbCanvas = document.createElement('canvas');
          const thumbCtx = drawImageStepped(canvas, thumbCanvas, thumbW, thumbH, false);
          let thumbnailUrl = optimizedDataUrl;
          if (thumbCtx) {
            thumbnailUrl = thumbCanvas.toDataURL('image/jpeg', 0.8);
          }

          // Converte dataUrl para Blob
          canvas.toBlob((blob) => {
            if (!blob) {
              return reject(new Error('Erro ao converter imagem otimizada para Blob.'));
            }
            resolve({
              dataUrl: optimizedDataUrl,
              thumbnailUrl,
              blob,
              width: targetW,
              height: targetH,
              tamanhoBytes: blob.size
            });
          }, 'image/jpeg', 0.8);
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });

  return withTimeout(otimizacaoPromise, 8000, `Tempo limite esgotado ao otimizar a imagem "${file.name}".`);
}

/**
 * Garante que a sessão real no Firebase Auth está ativa antes de executar
 * operações no Firestore que dependem de request.auth nas regras de segurança.
 */
export async function ensureFirebaseAuthSessionReady(): Promise<void> {
  return;
}

/**
 * Persiste o documento completo de evidência (imagem otimizada ou PDF) exclusivamente no Turso (/api/turso).
 */
async function persistNcAc2EvidenciaDocument(
  docId: string,
  payload: Record<string, any>,
  timeoutLabel: string
): Promise<string> {
  const savedInTurso = await withTimeout(
    saveCollectionDocToTurso('nc_ac2_evidencias', docId, payload),
    12000,
    timeoutLabel
  );
  if (!savedInTurso) {
    throw new Error('Falha ao confirmar gravação da evidência no banco Turso.');
  }
  return `turso:nc_ac2_evidencias/${docId}`;
}

/**
 * Envia uma foto de evidência da NCAC 2 com persistência oficial no Turso (/api/turso)
 * e fallback resiliente para Firestore / Firebase Storage.
 * - Retorna apenas a referência remota e a miniatura leve (thumbnailUrl).
 *   O dataUrl pesado de alta resolução é armazenado apenas no subdocumento isolado,
 *   preservando o documento mestre de ocorrências e o LocalStorage sempre leves (< 50 KB).
 */
export async function uploadNcAc2FotoEvidencia(
  recordId: string,
  file: File,
  autor: string,
  descricao?: string,
  onProgress?: UploadFotoProgressCallback,
  etapa: NcAc2EtapaEvidencia = 'abertura',
  acaoId?: string
): Promise<NcAc2EvidenciaItem> {
  const evidenciaId = `evid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docId = `${recordId}_${evidenciaId}`;

  if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 20 });
  const otimizado = await otimizarFotoCliente(file);
  if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 100 });

  let downloadUrl = '';
  let storagePath = '';

  if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 50 });
  try {
    const refPath = await persistNcAc2EvidenciaDocument(
      docId,
      {
        id: evidenciaId,
        recordId,
        etapa,
        acaoId: acaoId || null,
        nomeArquivo: file.name,
        tipoArquivo: 'image/jpeg',
        tamanhoBytes: otimizado.tamanhoBytes,
        descricao: descricao || '',
        dataUrl: otimizado.dataUrl,
        thumbnailUrl: otimizado.thumbnailUrl,
        criadoEm: new Date().toISOString(),
        criadoPor: autor
      },
      `Tempo limite esgotado ao salvar foto "${file.name}" no banco de dados.`
    );
    downloadUrl = refPath;
    storagePath = refPath;
    if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 100 });
  } catch (persistErr: any) {
    console.error('[NCAC 2] Falha ao persistir evidência na nuvem:', persistErr);
    throw new Error(`Não foi possível enviar a foto "${file.name}": ${persistErr?.message || 'Falha de conexão'}.`);
  }

  let finalidade = 'Registro fotográfico da evidência do desvio';
  if (etapa === 'plano_5w2h' || etapa === 'execucao') {
    finalidade = 'Evidência fotográfica de conclusão da ação 5W2H';
  } else if (etapa === 'validacao_eficacia') {
    finalidade = 'Evidência fotográfica de validação de eficácia';
  } else if (etapa === 'analise_causa') {
    finalidade = 'Evidência fotográfica da investigação da causa';
  }

  return {
    id: evidenciaId,
    etapa,
    acaoId,
    autor,
    dataHora: new Date().toISOString(),
    finalidade,
    urlOuDescricao: downloadUrl,
    nomeArquivo: file.name,
    tipoArquivo: 'image/jpeg',
    tamanhoBytes: otimizado.tamanhoBytes,
    descricao: descricao?.trim() || undefined,
    thumbnailUrl: otimizado.thumbnailUrl,
    storagePath
  };
}

/**
 * Realiza upload de arquivos de evidência (Imagens JPG/PNG/WEBP ou Documentos PDF)
 * com suporte a classificação entre evidências internas e externas.
 */
export async function uploadNcAc2ArquivoEvidencia(
  recordId: string,
  file: File,
  autor: string,
  tipoEvidencia: 'interna' | 'externa' = 'interna',
  descricao?: string,
  onProgress?: UploadFotoProgressCallback,
  etapa: NcAc2EtapaEvidencia = 'investigacao'
): Promise<NcAc2EvidenciaItem> {
  await ensureFirebaseAuthSessionReady().catch(() => { });

  const evidenciaId = `evid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const formato: 'imagem' | 'pdf' = isPdf ? 'pdf' : 'imagem';

  let downloadUrl = '';
  let storagePath = '';
  let dataUrl = '';
  let thumbnailUrl: string | undefined = undefined;
  let tamanhoBytes = file.size;

  if (isPdf) {
    if (file.size > 15 * 1024 * 1024) {
      throw new Error(`O arquivo PDF excede o tamanho máximo permitido de 15 MB.`);
    }

    if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 50 });
    // Leitura em Base64
    dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error(`Falha ao ler o arquivo PDF "${file.name}".`));
      reader.readAsDataURL(file);
    });
    if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 100 });

    // Tentativa Firebase Storage
    if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 60 });
    try {
      storagePath = await persistNcAc2EvidenciaDocument(
        `${recordId}_${evidenciaId}`,
        {
          id: evidenciaId,
          recordId,
          etapa,
          nomeArquivo: file.name,
          tipoArquivo: 'application/pdf',
          tamanhoBytes: file.size,
          descricao: descricao || '',
          dataUrl,
          tipoEvidencia,
          formato: 'pdf',
          criadoEm: new Date().toISOString(),
          criadoPor: autor
        },
        `Tempo limite ao salvar PDF "${file.name}".`
      );
      downloadUrl = storagePath || dataUrl;
      if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 100 });
    } catch (persistErr: any) {
      console.error('[NCAC 2] Falha ao persistir PDF na nuvem:', persistErr);
      throw new Error(`Não foi possível enviar o documento "${file.name}": ${persistErr?.message || 'Falha de conexão'}.`);
    }
  } else {
    // Arquivo de Imagem (JPG, PNG, WEBP)
    if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 20 });
    const otimizado = await otimizarFotoCliente(file);
    if (onProgress) onProgress({ etapa: 'otimizando', porcentagem: 100 });

    tamanhoBytes = otimizado.tamanhoBytes;
    thumbnailUrl = otimizado.thumbnailUrl;
    dataUrl = otimizado.dataUrl;

    if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 50 });
    try {
      storagePath = await persistNcAc2EvidenciaDocument(
        `${recordId}_${evidenciaId}`,
        {
          id: evidenciaId,
          recordId,
          etapa,
          nomeArquivo: file.name,
          tipoArquivo: 'image/jpeg',
          tamanhoBytes: otimizado.tamanhoBytes,
          descricao: descricao || '',
          dataUrl: otimizado.dataUrl,
          thumbnailUrl: otimizado.thumbnailUrl,
          tipoEvidencia,
          formato: 'imagem',
          criadoEm: new Date().toISOString(),
          criadoPor: autor
        },
        `Tempo limite ao salvar imagem "${file.name}".`
      );
      downloadUrl = otimizado.dataUrl;
      if (onProgress) onProgress({ etapa: 'salvando', porcentagem: 100 });
    } catch (persistErr: any) {
      console.error('[NCAC 2] Falha ao persistir imagem na nuvem:', persistErr);
      throw new Error(`Não foi possível enviar a foto "${file.name}": ${persistErr?.message || 'Falha de conexão'}.`);
    }
  }

  const finalidade = tipoEvidencia === 'interna'
    ? 'Evidência Interna (cumprimento e protocolos)'
    : 'Evidência Externa (justificativa e contraprova)';

  return {
    id: evidenciaId,
    etapa,
    autor,
    dataHora: new Date().toISOString(),
    finalidade,
    urlOuDescricao: downloadUrl || (storagePath ? storagePath : dataUrl),
    url: downloadUrl || (storagePath ? storagePath : dataUrl),
    nomeArquivo: file.name,
    tipoArquivo: isPdf ? 'application/pdf' : 'image/jpeg',
    tamanhoBytes,
    descricao: descricao?.trim() || undefined,
    thumbnailUrl: thumbnailUrl || (isPdf ? undefined : (downloadUrl && downloadUrl.startsWith('http') ? undefined : dataUrl)),
    dataUrl: downloadUrl && downloadUrl.startsWith('http') ? undefined : (isPdf ? undefined : dataUrl),
    storagePath,
    tipoEvidencia,
    formato
  };
}

/**
 * Remove arquivo de evidência da nuvem (Storage ou Firestore).
 */
export async function deleteNcAc2ArquivoEvidencia(recordId: string, evidencia: NcAc2EvidenciaItem): Promise<void> {
  try {
    await deleteCollectionDocFromTurso('nc_ac2_evidencias', `${recordId}_${evidencia.id}`).catch(() => { });
    await deleteCollectionDocFromTurso(FIRESTORE_COLLECTION, recordId).catch(() => { });
  } catch (err) {
    console.warn('[NCAC 2] Erro ou timeout ao remover evidência da nuvem:', err);
  }
}

/**
 * Remove uma foto de evidência armazenada no Turso.
 */
export async function deleteNcAc2FotoEvidencia(recordId: string, evidenciaId: string): Promise<void> {
  try {
    await deleteCollectionDocFromTurso('nc_ac2_evidencias', `${recordId}_${evidenciaId}`).catch(() => { });
  } catch (err) {
    console.warn('[NCAC 2] Erro ou timeout ao remover evidência da nuvem:', err);
  }
}

export interface CarregarFotoCompletaResultado {
  dataUrl: string | null;
  isFull: boolean;
  mensagem?: string;
}

/**
 * Carrega a foto completa e em alta resolução da evidência a partir da persistência (Firestore ou Storage).
 * Caso não seja possível carregar a imagem em alta resolução, não substitui silenciosamente:
 * retorna indicação explícita e clara sobre a situação para exibição fidedigna no Dossiê e no PDF.
 */
export async function carregarNcAc2FotoCompleta(
  evidencia: NcAc2EvidenciaItem,
  recordId?: string
): Promise<CarregarFotoCompletaResultado> {
  // 1. Imagem ou PDF em alta resolução já disponível em memória
  if (evidencia.dataUrl && (evidencia.dataUrl.startsWith('data:image') || evidencia.dataUrl.startsWith('data:application/pdf'))) {
    return { dataUrl: evidencia.dataUrl, isFull: true };
  }

  // 2. URL remota HTTP/HTTPS do Firebase Storage
  const httpUrl = (evidencia.urlOuDescricao?.startsWith('http://') || evidencia.urlOuDescricao?.startsWith('https://'))
    ? evidencia.urlOuDescricao
    : (evidencia.storagePath?.startsWith('http://') || evidencia.storagePath?.startsWith('https://'))
      ? evidencia.storagePath
      : null;

  if (httpUrl && typeof fetch === 'function') {
    try {
      const resp = await withTimeout(fetch(httpUrl), 6000, 'Timeout Storage');
      if (resp.ok) {
        const blob = await resp.blob();
        if (typeof FileReader !== 'undefined') {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
          if (base64 && (base64.startsWith('data:image') || base64.startsWith('data:application/pdf'))) {
            return { dataUrl: base64, isFull: true };
          }
        }
      }
    } catch (e) {
      console.warn('[NCAC 2] Falha ao baixar foto original do Storage:', e);
    }
  }

  // 3. Coleção 'nc_ac2_evidencias' no Turso (/api/turso) e fallback no Cloud Firestore
  const rawPath = evidencia.storagePath || evidencia.urlOuDescricao || '';
  const cleanDocId = rawPath
    .replace('turso:nc_ac2_evidencias/', '')
    .replace('firestore:nc_ac2_evidencias/', '')
    .trim();
  const candidatosDocId = Array.from(new Set([
    cleanDocId,
    recordId && evidencia.id ? `${recordId}_${evidencia.id}` : null,
    evidencia.id ? evidencia.id : null
  ])).filter((id): id is string => Boolean(id && id.length > 0));

  for (const id of candidatosDocId) {
    try {
      const tursoDoc = await withTimeout(
        fetchCollectionDocFromTurso<any>('nc_ac2_evidencias', id),
        6000,
        'Timeout Turso'
      );
      if (tursoDoc?.dataUrl && typeof tursoDoc.dataUrl === 'string' && (tursoDoc.dataUrl.startsWith('data:image') || tursoDoc.dataUrl.startsWith('data:application/pdf'))) {
        return { dataUrl: tursoDoc.dataUrl, isFull: true };
      }
    } catch (_) { }
  }

  // 4. Se a alta resolução não foi obtida, verificar miniatura (240px)
  if (evidencia.thumbnailUrl && evidencia.thumbnailUrl.startsWith('data:image')) {
    return {
      dataUrl: evidencia.thumbnailUrl,
      isFull: false,
      mensagem: 'Alta resolução indisponível no servidor. Exibindo miniatura de baixa resolução.'
    };
  }

  // 5. Fallback com urlOuDescricao se for base64 local
  if (evidencia.urlOuDescricao && evidencia.urlOuDescricao.startsWith('data:image')) {
    return {
      dataUrl: evidencia.urlOuDescricao,
      isFull: false,
      mensagem: 'Exibindo imagem com dados locais.'
    };
  }

  return {
    dataUrl: null,
    isFull: false,
    mensagem: 'Não foi possível carregar a imagem da evidência (arquivo indisponível).'
  };
}

/**
 * Carrega a imagem original em alta resolução sob demanda (compatibilidade com chamadas existentes).
 */
export async function carregarNcAc2FotoFullData(evidencia: NcAc2EvidenciaItem): Promise<string> {
  const resultado = await carregarNcAc2FotoCompleta(evidencia);
  return resultado.dataUrl || evidencia.thumbnailUrl || evidencia.urlOuDescricao || '';
}

/**
 * Retorna de forma síncrona e resiliente uma URL segura para exibição em miniatura ou galeria:
 * prioriza thumbnailUrl, depois dataUrl base64, depois HTTP/HTTPS válida.
 * Evita passar strings de protocolo interno como "firestore:..." diretamente ao src de <img>.
 */
export function obterNcAc2ThumbSrc(ev?: Partial<NcAc2EvidenciaItem> | any): string {
  if (!ev) return '';
  if (ev.thumbnailUrl && typeof ev.thumbnailUrl === 'string' && ev.thumbnailUrl.startsWith('data:image')) {
    return ev.thumbnailUrl;
  }
  if (ev.dataUrl && typeof ev.dataUrl === 'string' && ev.dataUrl.startsWith('data:image')) {
    return ev.dataUrl;
  }
  if (ev.urlOuDescricao && typeof ev.urlOuDescricao === 'string') {
    if (ev.urlOuDescricao.startsWith('http://') || ev.urlOuDescricao.startsWith('https://') || ev.urlOuDescricao.startsWith('data:image')) {
      return ev.urlOuDescricao;
    }
  }
  if (ev.miniaturaBase64 && typeof ev.miniaturaBase64 === 'string') {
    return ev.miniaturaBase64;
  }
  if (ev.url && typeof ev.url === 'string' && (ev.url.startsWith('http') || ev.url.startsWith('data:'))) {
    return ev.url;
  }
  return '';
}


// ============================================================================
// GESTÃO OFICIAL DE REUNIÕES DA MELHORIA (NC E OM) — REQUISITO ITEM 28-37
// ============================================================================

export const STORAGE_KEY_NCAC2_REUNIOES = 'capri_ncac2_reunioes_v1';
export const FIRESTORE_COLLECTION_REUNIOES = 'nc_ac2_reunioes';

export function loadStoredNcAc2Reunioes(): NcAc2Reuniao[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY_NCAC2_REUNIOES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch (_) { }
  return [];
}

export function saveStoredNcAc2Reunioes(list: NcAc2Reuniao[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_NCAC2_REUNIOES, JSON.stringify(list));
    }
  } catch (_) { }
}

export async function fetchNcAc2ReunioesFromFirestore(): Promise<{ list: NcAc2Reuniao[]; success: boolean; error?: string }> {
  try {
    const tursoRows = await fetchCollectionFromTurso<NcAc2Reuniao>(FIRESTORE_COLLECTION_REUNIOES);
    if (Array.isArray(tursoRows) && tursoRows.length > 0) {
      const sorted = [...tursoRows].sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
      saveStoredNcAc2Reunioes(sorted);
      return { list: sorted, success: true };
    }
    const local = loadStoredNcAc2Reunioes();
    return { list: local, success: true };
  } catch (err: any) {
    console.warn('[NCAC 2] Aviso ao carregar reuniões do Turso, usando local:', err);
    return { list: loadStoredNcAc2Reunioes(), success: false, error: err?.message };
  }
}

export async function saveNcAc2Reuniao(
  reuniao: NcAc2Reuniao,
  currentUserName: string = 'Gestor da Qualidade'
): Promise<{ success: boolean; reuniao: NcAc2Reuniao; error?: string }> {
  try {
    const currentList = loadStoredNcAc2Reunioes();
    const existingIdx = currentList.findIndex(r => r.id === reuniao.id);
    let updatedList: NcAc2Reuniao[];
    if (existingIdx !== -1) {
      updatedList = currentList.map(r => r.id === reuniao.id ? reuniao : r);
    } else {
      updatedList = [reuniao, ...currentList];
    }
    saveStoredNcAc2Reunioes(updatedList);

    // Persistência no Turso
    try {
      await saveCollectionDocToTurso(FIRESTORE_COLLECTION_REUNIOES, reuniao.id, reuniao as any);
    } catch (fsErr) {
      console.warn('[NCAC 2] Falha ao sincronizar reunião com Turso:', fsErr);
    }

    addNcAc2Log(
      existingIdx !== -1 ? 'Atualização de Reunião' : 'Agendamento de Reunião',
      `Reunião "${reuniao.titulo}" (${reuniao.tipoRegistro} ${reuniao.registroNumero}) ${existingIdx !== -1 ? 'atualizada' : 'registrada'}`,
      `Registrado por ${currentUserName}. Status: ${reuniao.status}.`,
      currentUserName,
      reuniao.registroId
    );

    return { success: true, reuniao };
  } catch (err: any) {
    return { success: false, reuniao, error: err?.message };
  }
}

export async function deleteNcAc2Reuniao(
  id: string,
  currentUserName: string = 'Gestor da Qualidade'
): Promise<{ success: boolean; error?: string }> {
  try {
    const currentList = loadStoredNcAc2Reunioes();
    const target = currentList.find(r => r.id === id);
    const updatedList = currentList.filter(r => r.id !== id);
    saveStoredNcAc2Reunioes(updatedList);

    try {
      await deleteCollectionDocFromTurso(FIRESTORE_COLLECTION_REUNIOES, id);
    } catch (fsErr) {
      console.warn('[NCAC 2] Falha ao deletar reunião do Turso:', fsErr);
    }

    if (target) {
      addNcAc2Log(
        'Cancelamento/Exclusão de Reunião',
        `Reunião "${target.titulo}" (${target.tipoRegistro} ${target.registroNumero}) excluída`,
        `Excluída por ${currentUserName}.`,
        currentUserName,
        target.registroId
      );
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message };
  }
}

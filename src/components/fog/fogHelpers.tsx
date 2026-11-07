import React from 'react';
import { FogApplication, FogServiceType } from './types';
import { Bug, Building2, Flame } from 'lucide-react';

export const MESES_NOMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const DIAS_SEMANA_COMPLETOS = [
  { index: 0, nome: 'DOMINGO', isDomingo: true, isSabado: false },
  { index: 1, nome: 'SEGUNDA', isDomingo: false, isSabado: false },
  { index: 2, nome: 'TERÇA', isDomingo: false, isSabado: false },
  { index: 3, nome: 'QUARTA', isDomingo: false, isSabado: false },
  { index: 4, nome: 'QUINTA', isDomingo: false, isSabado: false },
  { index: 5, nome: 'SEXTA', isDomingo: false, isSabado: false },
  { index: 6, nome: 'SÁBADO', isDomingo: false, isSabado: true },
];

export const SERVICE_CONFIG: Record<FogServiceType, {
  label: string;
  shortLabel: string;
  bgSolid: string;
  textSolid: string;
  borderSolid: string;
  badgeClass: string;
  dotColor: string;
  iconName: 'bug' | 'building' | 'flame';
}> = {
  'Dedetização — Armazém e Portaria': {
    label: 'Dedetização — Armazém e Portaria',
    shortLabel: 'Dedetização — Armazém e Portaria',
    bgSolid: 'bg-gradient-to-r from-rose-800 via-rose-900 to-rose-950',
    textSolid: 'text-white',
    borderSolid: 'border-rose-400/60',
    badgeClass: 'bg-rose-950 text-rose-200 border border-rose-500/50 shadow-xs',
    dotColor: '#f43f5e',
    iconName: 'bug'
  },
  'Dedetização — Escritório': {
    label: 'Dedetização — Escritório',
    shortLabel: 'Dedetização — Escritório',
    bgSolid: 'bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-950',
    textSolid: 'text-white',
    borderSolid: 'border-blue-400/60',
    badgeClass: 'bg-blue-950 text-blue-200 border border-blue-500/50 shadow-xs',
    dotColor: '#38bdf8',
    iconName: 'building'
  },
  'FOG — Armazém (Termonebulização)': {
    label: 'FOG — Armazém (Termonebulização)',
    shortLabel: 'FOG — Armazém (Termonebulização)',
    bgSolid: 'bg-gradient-to-r from-slate-800 via-slate-900 to-zinc-950',
    textSolid: 'text-white',
    borderSolid: 'border-amber-500/50',
    badgeClass: 'bg-slate-900 text-amber-200 border border-amber-500/50 shadow-xs',
    dotColor: '#f59e0b',
    iconName: 'flame'
  },
  'Dedetização Escritório & Fog Armazém': {
    label: 'Dedetização — Escritório',
    shortLabel: 'Dedetização — Escritório',
    bgSolid: 'bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-950',
    textSolid: 'text-white',
    borderSolid: 'border-blue-400/60',
    badgeClass: 'bg-blue-950 text-blue-200 border border-blue-500/50 shadow-xs',
    dotColor: '#38bdf8',
    iconName: 'building'
  },
  'FOG / Termonebulização — Armazém': {
    label: 'FOG — Armazém (Termonebulização)',
    shortLabel: 'FOG — Armazém (Termonebulização)',
    bgSolid: 'bg-gradient-to-r from-slate-800 via-slate-900 to-zinc-950',
    textSolid: 'text-white',
    borderSolid: 'border-amber-500/50',
    badgeClass: 'bg-slate-900 text-amber-200 border border-amber-500/50 shadow-xs',
    dotColor: '#f59e0b',
    iconName: 'flame'
  }
};

export interface AvailableServiceItem {
  tipo: FogServiceType;
  label: string;
  setor: string;
  activeBorder: string;
  activeBg: string;
  dotColor: string;
}

export const AVAILABLE_SERVICES: AvailableServiceItem[] = [
  {
    tipo: 'Dedetização — Armazém e Portaria',
    label: 'Dedetização — Armazém e Portaria',
    setor: 'Armazém Geral e Portaria',
    activeBorder: 'border-rose-500 dark:border-rose-400',
    activeBg: 'bg-rose-500/10 dark:bg-rose-950/40',
    dotColor: 'bg-rose-500'
  },
  {
    tipo: 'Dedetização — Escritório',
    label: 'Dedetização — Escritório',
    setor: 'Escritório Administrativo',
    activeBorder: 'border-sky-500 dark:border-sky-400',
    activeBg: 'bg-sky-500/10 dark:bg-sky-950/40',
    dotColor: 'bg-sky-400'
  },
  {
    tipo: 'FOG — Armazém (Termonebulização)',
    label: 'FOG — Armazém (Termonebulização)',
    setor: 'Armazém Geral (Termonebulização)',
    activeBorder: 'border-amber-500 dark:border-amber-400',
    activeBg: 'bg-amber-500/10 dark:bg-amber-950/40',
    dotColor: 'bg-amber-500'
  }
];

export const renderServiceIcon = (tipo: FogServiceType, size = 13, className = '') => {
  const cfg = SERVICE_CONFIG[tipo];
  if (!cfg) return <Bug size={size} className={className} />;
  if (cfg.iconName === 'bug') return <Bug size={size} className={className} />;
  if (cfg.iconName === 'building') return <Building2 size={size} className={className} />;
  if (cfg.iconName === 'flame') return <Flame size={size} className={className} />;
  return <Bug size={size} className={className} />;
};

export function normalizarTipoServico(app: FogApplication): FogServiceType {
  const raw = (app.tipoServico || '').trim();
  if (raw === 'Dedetização — Armazém e Portaria') return 'Dedetização — Armazém e Portaria';
  if (raw === 'Dedetização — Escritório') return 'Dedetização — Escritório';
  if (raw === 'FOG — Armazém (Termonebulização)' || raw === 'FOG / Termonebulização — Armazém') return 'FOG — Armazém (Termonebulização)';
  if (raw === 'Dedetização Escritório & Fog Armazém') return 'Dedetização — Escritório';

  const text = `${raw} ${app.galpaoSetor || ''} ${app.metodo || ''} ${app.observacoes || ''}`.toLowerCase();
  if (text.includes('escritório') || text.includes('escritorio')) {
    return 'Dedetização — Escritório';
  }
  if (text.includes('termonebulização') || text.includes('fog')) {
    return 'FOG — Armazém (Termonebulização)';
  }
  return 'Dedetização — Armazém e Portaria';
}

export function getFeriadosNacionais(ano: number): Map<string, string> {
  const feriados = new Map<string, string>();

  // 1. Feriados Fixos
  feriados.set(`${ano}-01-01`, 'Confraternização Universal');
  feriados.set(`${ano}-04-21`, 'Tiradentes');
  feriados.set(`${ano}-05-01`, 'Dia do Trabalho');
  feriados.set(`${ano}-07-09`, 'Rev. Constitucionalista (SP)');
  feriados.set(`${ano}-09-07`, 'Independência do Brasil');
  feriados.set(`${ano}-10-12`, 'Nossa Sra. Aparecida');
  feriados.set(`${ano}-11-02`, 'Finados');
  feriados.set(`${ano}-11-15`, 'Proclamação da República');
  feriados.set(`${ano}-11-20`, 'Consciência Negra');
  feriados.set(`${ano}-12-13`, 'Padroeiro de Ourinhos');
  feriados.set(`${ano}-12-25`, 'Natal');

  // 2. Feriados Móveis baseados no Domingo de Páscoa (Algoritmo de Meeus/Jones/Butcher)
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mesPascoa = Math.floor((h + l - 7 * m + 114) / 31);
  const diaPascoa = ((h + l - 7 * m + 114) % 31) + 1;

  const dataPascoa = new Date(Date.UTC(ano, mesPascoa - 1, diaPascoa));

  const addDias = (dataBase: Date, dias: number): string => {
    const d = new Date(dataBase);
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().split('T')[0];
  };

  feriados.set(addDias(dataPascoa, -48), 'Carnaval');
  feriados.set(addDias(dataPascoa, -47), 'Carnaval');
  feriados.set(addDias(dataPascoa, -2), 'Sexta-feira Santa');
  feriados.set(addDias(dataPascoa, 0), 'Páscoa');
  feriados.set(addDias(dataPascoa, 60), 'Corpus Christi');

  return feriados;
}

/**
 * Avalia se uma aplicação está próxima (hoje, amanhã ou em até 2 dias) e ainda não realizada
 */
export function isUpcomingApplication(app: FogApplication, hojeIso: string): boolean {
  if (app.status === 'REALIZADO' || app.status === 'CANCELADO') return false;
  if (!app.data) return false;
  
  const dApp = new Date(`${app.data}T00:00:00`);
  const dHoje = new Date(`${hojeIso}T00:00:00`);
  const diffTime = dApp.getTime() - dHoje.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays >= 0 && diffDays <= 2;
}

export const CLOUD_PUBLIC_APP_URL = 'https://capri-nexus.vercel.app';
export const CANONICAL_SHARE_TOKEN = '8F4K92XQ';
export const VALID_SHARE_TOKENS = new Set(['8F4K92XQ', '8Kx92LmQp7']);
export const FOG_PUBLIC_SHARE_STORAGE_KEY = 'talos_fog_public_share_token';

/**
 * Obtém o token aleatório oficial e seguro para a rota pública de visualização.
 * Rota opaca não-sequencial (ex: 8F4K92XQ) sem expor nomes internos de módulos.
 */
export function getOrGenerateShareToken(): string {
  return CANONICAL_SHARE_TOKEN;
}

/**
 * Validação rigorosa do token de segurança para a rota pública
 * Permite apenas tokens autorizados, retornando 404 / Acesso Negado para qualquer outro identificador.
 */
export function isValidShareToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const clean = token.trim();
  return VALID_SHARE_TOKENS.has(clean);
}

/**
 * Gera a URL oficial de compartilhamento público na nuvem (sempre endereço público da nuvem, NUNCA localhost)
 * Rota opaca e exclusiva /#/r/:token sem expor estrutura interna, para acesso direto de qualquer rede ou cidade.
 */
export function getPublicCalendarShareUrl(): string {
  const isLocal = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' || 
    window.location.hostname === '127.0.0.1'
  );
  if (!isLocal && typeof window !== 'undefined' && window.location.origin) {
    return `${window.location.origin}/#/r/${CANONICAL_SHARE_TOKEN}`;
  }
  return `${CLOUD_PUBLIC_APP_URL}/#/r/${CANONICAL_SHARE_TOKEN}`;
}

export function getLocalCalendarShareUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return `${window.location.origin}/#/r/${CANONICAL_SHARE_TOKEN}`;
  }
  return `http://localhost:3000/#/r/${CANONICAL_SHARE_TOKEN}`;
}


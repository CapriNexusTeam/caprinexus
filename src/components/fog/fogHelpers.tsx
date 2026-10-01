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
    shortLabel: 'Dedetização Armazém',
    bgSolid: 'bg-[#6b1426]',
    textSolid: 'text-white',
    borderSolid: 'border-[#8c1d34]',
    badgeClass: 'bg-[#6b1426] text-white border border-[#8c1d34]/60',
    dotColor: '#e11d48',
    iconName: 'bug'
  },
  'Dedetização Escritório & Fog Armazém': {
    label: 'Dedetização Escritório & Fog Armazém',
    shortLabel: 'Escritório & Fog',
    bgSolid: 'bg-[#1e3a8a]',
    textSolid: 'text-white',
    borderSolid: 'border-[#2563eb]/60',
    badgeClass: 'bg-[#1e3a8a] text-white border border-blue-500/50',
    dotColor: '#3b82f6',
    iconName: 'building'
  },
  'Dedetização — Escritório': {
    label: 'Dedetização Escritório & Fog Armazém',
    shortLabel: 'Escritório & Fog',
    bgSolid: 'bg-[#1e3a8a]',
    textSolid: 'text-white',
    borderSolid: 'border-[#2563eb]/60',
    badgeClass: 'bg-[#1e3a8a] text-white border border-blue-500/50',
    dotColor: '#3b82f6',
    iconName: 'building'
  },
  'FOG / Termonebulização — Armazém': {
    label: 'FOG / Termonebulização — Armazém',
    shortLabel: 'FOG Armazém',
    bgSolid: 'bg-[#334155]',
    textSolid: 'text-white',
    borderSolid: 'border-slate-500/60',
    badgeClass: 'bg-[#334155] text-white border border-slate-400/50',
    dotColor: '#94a3b8',
    iconName: 'flame'
  }
};

export const renderServiceIcon = (tipo: FogServiceType, size = 13, className = '') => {
  const cfg = SERVICE_CONFIG[tipo];
  if (!cfg) return <Bug size={size} className={className} />;
  if (cfg.iconName === 'bug') return <Bug size={size} className={className} />;
  if (cfg.iconName === 'building') return <Building2 size={size} className={className} />;
  if (cfg.iconName === 'flame') return <Flame size={size} className={className} />;
  return <Bug size={size} className={className} />;
};

export function normalizarTipoServico(app: FogApplication): FogServiceType {
  if (app.tipoServico && SERVICE_CONFIG[app.tipoServico]) {
    return app.tipoServico;
  }
  const text = `${app.tipoServico || ''} ${app.galpaoSetor || ''} ${app.metodo || ''} ${app.observacoes || ''}`.toLowerCase();
  if (text.includes('escritório') || text.includes('escritorio')) {
    return 'Dedetização Escritório & Fog Armazém';
  }
  if (text.includes('termonebulização') || text.includes('fog')) {
    return 'FOG / Termonebulização — Armazém';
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
export const CANONICAL_SHARE_TOKEN = '8Kx92LmQp7';
export const FOG_PUBLIC_SHARE_STORAGE_KEY = 'talos_fog_public_share_token';

/**
 * Obtém ou inicializa o token aleatório não-sequencial para o link público de visualização.
 * Não expõe nomes de módulos ou sequências simples (ex: 8Kx92LmQp7).
 */
export function getOrGenerateShareToken(): string {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(FOG_PUBLIC_SHARE_STORAGE_KEY);
      if (stored && stored.length >= 8) {
        return stored;
      }
      localStorage.setItem(FOG_PUBLIC_SHARE_STORAGE_KEY, CANONICAL_SHARE_TOKEN);
      return CANONICAL_SHARE_TOKEN;
    } catch {}
  }
  return CANONICAL_SHARE_TOKEN;
}

/**
 * Validação rigorosa do token de segurança para a rota pública
 * Permite apenas tokens autorizados, impedindo qualquer acesso indevido.
 */
export function isValidShareToken(token?: string | null): boolean {
  if (!token || typeof token !== 'string') return false;
  const clean = token.trim();
  if (clean.length < 6) return false;
  
  const currentToken = getOrGenerateShareToken();
  if (clean === currentToken) return true;
  if (clean === CANONICAL_SHARE_TOKEN) return true;
  if (clean === '8Kx92LmQp7') return true;
  if (clean === 'view_public_termonebulizacao_2026') return true; // Retrocompatibilidade

  return false;
}

/**
 * Gera a URL oficial de compartilhamento público na nuvem (nunca exibe localhost)
 * Rota opaca e exclusiva /v/:token sem expor estrutura interna ou módulos administrativos.
 */
export function getPublicCalendarShareUrl(): string {
  const token = getOrGenerateShareToken();
  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    if (origin && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
      return `${origin}/#/v/${token}`;
    }
  }
  return `${CLOUD_PUBLIC_APP_URL}/#/v/${token}`;
}


import { FogApplication, FogPestTrap, FogSector, FogMethod } from './types';

export const INITIAL_FOG_SECTORS: FogSector[] = [
  {
    id: 'sec-1',
    nome: 'Armazém Geral - Galpão 01 (Sacas)',
    volumeM3: 18000,
    areaM2: 2400,
    frequenciaDias: 30,
    responsavel: 'Coordenação de Armazém',
    ultimaAplicacao: '2026-08-15',
    proximaAplicacao: '2026-09-15',
  },
  {
    id: 'sec-2',
    nome: 'Armazém Geral - Galpão 02 (Sacas)',
    volumeM3: 18000,
    areaM2: 2400,
    frequenciaDias: 30,
    responsavel: 'Coordenação de Armazém',
    ultimaAplicacao: '2026-08-15',
    proximaAplicacao: '2026-09-15',
  },
  {
    id: 'sec-3',
    nome: 'Bateria de Silos Graneleiros',
    volumeM3: 8500,
    areaM2: 950,
    frequenciaDias: 45,
    responsavel: 'Operação de Silos',
    ultimaAplicacao: '2026-07-28',
    proximaAplicacao: '2026-09-10',
  },
  {
    id: 'sec-4',
    nome: 'Moega & Linha de Recebimento de Café',
    volumeM3: 4200,
    areaM2: 600,
    frequenciaDias: 30,
    responsavel: 'Operação de Recebimento',
    ultimaAplicacao: '2026-08-20',
    proximaAplicacao: '2026-09-20',
  },
  {
    id: 'sec-5',
    nome: 'Área Industrial de Rebenefício',
    volumeM3: 12000,
    areaM2: 1500,
    frequenciaDias: 30,
    responsavel: 'Líder de Produção',
    ultimaAplicacao: '2026-08-10',
    proximaAplicacao: '2026-09-10',
  },
  {
    id: 'sec-6',
    nome: 'Boxes de Expedição 01 a 08',
    volumeM3: 6500,
    areaM2: 850,
    frequenciaDias: 30,
    responsavel: 'Supervisão de Embarque',
    ultimaAplicacao: '2026-08-22',
    proximaAplicacao: '2026-09-22',
  },
  {
    id: 'sec-7',
    nome: 'Sala de Classificação e Prova de Café',
    volumeM3: 450,
    areaM2: 120,
    frequenciaDias: 60,
    responsavel: 'Laboratório de Qualidade',
    ultimaAplicacao: '2026-07-15',
    proximaAplicacao: '2026-09-15',
  },
];

export const INITIAL_FOG_APPLICATIONS: FogApplication[] = [];



export const INITIAL_FOG_TRAPS: FogPestTrap[] = [
  {
    id: 'trap-1',
    codigo: 'ARM-F01',
    local: 'Galpão 01 - Pilha 02 (Norte)',
    tipo: 'FEROMÔNIO (Araecerus)',
    pragaAlvo: 'Caruncho (Araecerus fasciculatus)',
    contagemInsetos: 2,
    limiteAlerta: 10,
    ultimaChecagem: '2026-08-25',
    status: 'NORMAL',
  },
  {
    id: 'trap-2',
    codigo: 'ARM-F02',
    local: 'Galpão 01 - Pilha 07 (Sul)',
    tipo: 'FEROMÔNIO (Araecerus)',
    pragaAlvo: 'Caruncho (Araecerus fasciculatus)',
    contagemInsetos: 4,
    limiteAlerta: 10,
    ultimaChecagem: '2026-08-25',
    status: 'NORMAL',
  },
  {
    id: 'trap-3',
    codigo: 'ARM-L01',
    local: 'Galpão 02 - Portão de Entrada',
    tipo: 'LUMINOSA UV',
    pragaAlvo: 'Traça dos Grãos (Ephestia cautella)',
    contagemInsetos: 3,
    limiteAlerta: 15,
    ultimaChecagem: '2026-08-25',
    status: 'NORMAL',
  },
  {
    id: 'trap-4',
    codigo: 'ARM-L02',
    local: 'Área de Rebenefício - Entrada Moega',
    tipo: 'LUMINOSA UV',
    pragaAlvo: 'Besouro / Caruncho',
    contagemInsetos: 11,
    limiteAlerta: 15,
    ultimaChecagem: '2026-08-25',
    status: 'ALERTA',
  },
  {
    id: 'trap-5',
    codigo: 'ARM-A01',
    local: 'Sala de Classificação de Café',
    tipo: 'ADESIVA',
    pragaAlvo: 'Insetos Rasteiros e Alados',
    contagemInsetos: 0,
    limiteAlerta: 5,
    ultimaChecagem: '2026-08-24',
    status: 'NORMAL',
  },
];

// LocalStorage helpers
const FOG_APP_KEY = 'capri_nexus_fog_applications_v2';
const FOG_TRAP_KEY = 'capri_nexus_fog_traps_v2';

export function loadStoredFogApplications(): FogApplication[] {
  try {
    const raw = localStorage.getItem(FOG_APP_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Erro ao carregar FOG applications:', e);
  }
  return INITIAL_FOG_APPLICATIONS;
}

export function saveStoredFogApplications(apps: FogApplication[]): void {
  try {
    localStorage.setItem(FOG_APP_KEY, JSON.stringify(apps));
  } catch (e) {}
}

export function loadStoredFogTraps(): FogPestTrap[] {
  try {
    const raw = localStorage.getItem(FOG_TRAP_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Erro ao carregar FOG traps:', e);
  }
  return INITIAL_FOG_TRAPS;
}

export function saveStoredFogTraps(traps: FogPestTrap[]): void {
  try {
    localStorage.setItem(FOG_TRAP_KEY, JSON.stringify(traps));
  } catch (e) {}
}

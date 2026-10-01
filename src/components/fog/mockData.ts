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

export const INITIAL_FOG_APPLICATIONS: FogApplication[] = [
  // 01 JANEIRO 2026
  {
    id: 'fog-2026-01-09',
    data: '2026-01-09',
    mes: 1,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-01-09T20:30:00.000Z'
  },
  {
    id: 'fog-2026-01-17',
    data: '2026-01-17',
    mes: 1,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-01-17T20:30:00.000Z'
  },
  {
    id: 'fog-2026-01-31',
    data: '2026-01-31',
    mes: 1,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-01-31T20:30:00.000Z'
  },

  // 02 FEVEREIRO 2026
  {
    id: 'fog-2026-02-06',
    data: '2026-02-06',
    mes: 2,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-02-06T20:30:00.000Z'
  },
  {
    id: 'fog-2026-02-07',
    data: '2026-02-07',
    mes: 2,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-02-07T20:30:00.000Z'
  },
  {
    id: 'fog-2026-02-28',
    data: '2026-02-28',
    mes: 2,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-02-28T20:30:00.000Z'
  },

  // 03 MARÇO 2026
  {
    id: 'fog-2026-03-06',
    data: '2026-03-06',
    mes: 3,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-03-06T20:30:00.000Z'
  },
  {
    id: 'fog-2026-03-21',
    data: '2026-03-21',
    mes: 3,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Alterado do dia 14 para o dia 21',
    dataRealizacao: '2026-03-21T20:30:00.000Z'
  },
  {
    id: 'fog-2026-03-28',
    data: '2026-03-28',
    mes: 3,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-03-28T20:30:00.000Z'
  },

  // 04 ABRIL 2026
  {
    id: 'fog-2026-04-02',
    data: '2026-04-02',
    mes: 4,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Alterado do dia 3 para o dia 2 - motivo feriado',
    dataRealizacao: '2026-04-02T20:30:00.000Z'
  },
  {
    id: 'fog-2026-04-11',
    data: '2026-04-11',
    mes: 4,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-04-11T20:30:00.000Z'
  },
  {
    id: 'fog-2026-04-25',
    data: '2026-04-25',
    mes: 4,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-04-25T20:30:00.000Z'
  },

  // 05 MAIO 2026
  {
    id: 'fog-2026-05-08',
    data: '2026-05-08',
    mes: 5,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-05-08T20:30:00.000Z'
  },
  {
    id: 'fog-2026-05-09',
    data: '2026-05-09',
    mes: 5,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-05-09T20:30:00.000Z'
  },
  {
    id: 'fog-2026-05-23',
    data: '2026-05-23',
    mes: 5,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-05-23T20:30:00.000Z'
  },

  // 06 JUNHO 2026
  {
    id: 'fog-2026-06-05',
    data: '2026-06-05',
    mes: 6,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-06-05T20:30:00.000Z'
  },
  {
    id: 'fog-2026-06-13',
    data: '2026-06-13',
    mes: 6,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-06-13T20:30:00.000Z'
  },
  {
    id: 'fog-2026-06-27',
    data: '2026-06-27',
    mes: 6,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-06-27T20:30:00.000Z'
  },

  // 07 JULHO 2026
  {
    id: 'fog-2026-07-03',
    data: '2026-07-03',
    mes: 7,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-07-03T20:30:00.000Z'
  },
  {
    id: 'fog-2026-07-11',
    data: '2026-07-11',
    mes: 7,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-07-11T20:30:00.000Z'
  },
  {
    id: 'fog-2026-07-25',
    data: '2026-07-25',
    mes: 7,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-07-25T20:30:00.000Z'
  },

  // 08 AGOSTO 2026
  {
    id: 'fog-2026-08-07',
    data: '2026-08-07',
    mes: 8,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-08-07T20:30:00.000Z'
  },
  {
    id: 'fog-2026-08-15',
    data: '2026-08-15',
    mes: 8,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'PENDENTE',
    observacoes: 'Executado só a Fog, pendente Dedetização no Escritório.'
  },
  {
    id: 'fog-2026-08-29',
    data: '2026-08-29',
    mes: 8,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-08-29T20:30:00.000Z'
  },

  // 09 SETEMBRO 2026
  {
    id: 'fog-2026-09-04',
    data: '2026-09-04',
    mes: 9,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-09-04T20:30:00.000Z'
  },
  {
    id: 'fog-2026-09-12',
    data: '2026-09-12',
    mes: 9,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-09-12T20:30:00.000Z'
  },
  {
    id: 'fog-2026-09-26',
    data: '2026-09-26',
    mes: 9,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'REALIZADO',
    observacoes: 'Executado conforme cronograma',
    dataRealizacao: '2026-09-26T20:30:00.000Z'
  },

  // 10 OUTUBRO 2026
  {
    id: 'fog-2026-10-02',
    data: '2026-10-02',
    mes: 10,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-10-10',
    data: '2026-10-10',
    mes: 10,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-10-24',
    data: '2026-10-24',
    mes: 10,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },

  // 11 NOVEMBRO 2026
  {
    id: 'fog-2026-11-06',
    data: '2026-11-06',
    mes: 11,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-11-14',
    data: '2026-11-14',
    mes: 11,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-11-28',
    data: '2026-11-28',
    mes: 11,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },

  // 12 DEZEMBRO 2026
  {
    id: 'fog-2026-12-04',
    data: '2026-12-04',
    mes: 12,
    ano: 2026,
    tipoServico: 'Dedetização — Armazém e Portaria',
    galpaoSetor: 'Armazém Geral e Portaria',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-12-12',
    data: '2026-12-12',
    mes: 12,
    ano: 2026,
    tipoServico: 'Dedetização Escritório & Fog Armazém',
    galpaoSetor: 'Escritório Administrativo & Armazém',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
  {
    id: 'fog-2026-12-19',
    data: '2026-12-19',
    mes: 12,
    ano: 2026,
    tipoServico: 'FOG / Termonebulização — Armazém',
    galpaoSetor: 'Armazém Geral (Termonebulização)',
    horaInicio: '18:00',
    horaTermino: '20:30',
    status: 'AGENDADO',
    observacoes: ''
  },
];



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
const FOG_APP_KEY = 'capri_nexus_fog_applications_v4';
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

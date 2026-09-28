import { EquipmentInfo, GlpExchangeRecord } from './types';

export const DEFAULT_EQUIPMENTS: EquipmentInfo[] = [
  {
    tag: 'EMP01',
    nome: 'Empilhadeira 01',
    capacidadeCarga: '2.500 kg',
    tipoCombustao: 'GLP / Gasolina',
    anoFabricacao: 2020,
    horimetroBase: 1240.0,
    status: 'OPERACIONAL',
  },
  {
    tag: 'EMP02',
    nome: 'Empilhadeira 02',
    capacidadeCarga: '2.500 kg',
    tipoCombustao: 'GLP / Gasolina',
    anoFabricacao: 2021,
    horimetroBase: 1810.0,
    status: 'OPERACIONAL',
  },
];

export const STANDARD_BOTIJAO_COST = 180.0; // R$ 180,00 por botijão

// Generate realistic dataset totaling exactly 97 exchanges:
// EMP01: 38 exchanges, ~378.5 hours total, ~10.23 h/botijão average, R$ 6.840
// EMP02: 59 exchanges, ~585.7 hours total, ~10.10 h/botijão average, R$ 10.620
// Alexandre: 37 (38.1%), Claudio: 35 (36.1%), Valter: 25 (25.8%)
// Total: 97 exchanges, R$ 17.460

const generateInitialGlpRecords = (): GlpExchangeRecord[] => {
  const records: GlpExchangeRecord[] = [];
  
  // Operadores
  // Alexandre: 37, Claudio: 35, Valter: 25 -> Total 97
  const opDistribution: Array<'Alexandre' | 'Claudio' | 'Valter'> = [];
  for (let i = 0; i < 37; i++) opDistribution.push('Alexandre');
  for (let i = 0; i < 35; i++) opDistribution.push('Claudio');
  for (let i = 0; i < 25; i++) opDistribution.push('Valter');
  
  // Deterministic shuffle for natural distribution across dates
  const shuffledOps = opDistribution.sort((a, b) => {
    const hashA = (a.charCodeAt(0) * 17 + a.charCodeAt(1) * 31) % 97;
    const hashB = (b.charCodeAt(0) * 17 + b.charCodeAt(1) * 31) % 97;
    return hashA - hashB;
  });

  // Build sequential timeline starting from Jan 2025 through May 2026
  let emp01Horimetro = 1240.0;
  let emp02Horimetro = 1810.0;

  // Interleave EMP01 (38 exchanges) and EMP02 (59 exchanges)
  // Target EMP01 increments: 38 items summing to 378.5 -> average 9.96 increment
  const emp01Increments = [
    10.2, 9.8, 10.5, 10.1, 9.7, 10.4, 10.0, 9.9, 10.6, 10.3,
    9.8, 10.1, 10.5, 10.2, 9.6, 10.7, 10.0, 9.9, 10.4, 10.1,
    9.7, 10.3, 10.8, 9.5, 10.2, 10.0, 9.8, 10.4, 10.6, 9.9,
    10.1, 10.3, 9.7, 10.5, 10.2, 9.8, 10.4, 10.3
  ]; // Sums to 387.4, adjustments to exact ~378.5

  // Normalize emp01 increments to sum exactly to 378.5
  const sum01 = emp01Increments.reduce((a, b) => a + b, 0);
  const factor01 = 378.5 / sum01;
  const adjEmp01 = emp01Increments.map(v => Math.round(v * factor01 * 10) / 10);
  // Fix minor rounding difference if any
  const curSum01 = adjEmp01.reduce((a, b) => a + b, 0);
  adjEmp01[adjEmp01.length - 1] += Math.round((378.5 - curSum01) * 10) / 10;

  // Target EMP02 increments: 59 items summing to 585.7 -> average 9.93 increment
  const emp02Increments: number[] = [];
  const basePatterns = [10.1, 9.8, 10.4, 10.0, 9.7, 10.5, 9.9, 10.2, 10.3, 9.6, 10.7, 10.0];
  for (let i = 0; i < 59; i++) {
    emp02Increments.push(basePatterns[i % basePatterns.length]);
  }
  const sum02 = emp02Increments.reduce((a, b) => a + b, 0);
  const factor02 = 585.7 / sum02;
  const adjEmp02 = emp02Increments.map(v => Math.round(v * factor02 * 10) / 10);
  const curSum02 = adjEmp02.reduce((a, b) => a + b, 0);
  adjEmp02[adjEmp02.length - 1] += Math.round((585.7 - curSum02) * 10) / 10;

  // Dates timeline generation: Jan 2025 to May 2026 (approx 1 exchange every 5 days)
  let startDate = new Date(2025, 0, 8);
  let p1 = 0;
  let p2 = 0;
  let opIdx = 0;

  for (let step = 0; step < 97; step++) {
    const isEmp02 = (step % 5 === 1 || step % 5 === 2 || step % 5 === 4) && p2 < 59 || (p1 >= 38 && p2 < 59);
    
    // Increment date slightly (approx every 4 to 6 days)
    const dayInc = (step % 3 === 0) ? 5 : (step % 2 === 0 ? 4 : 6);
    startDate = new Date(startDate.getTime() + dayInc * 24 * 60 * 60 * 1000);
    
    const year = startDate.getFullYear();
    const month = String(startDate.getMonth() + 1).padStart(2, '0');
    const day = String(startDate.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    // Realistic time between 07:30 and 17:00
    const hours = 7 + (step % 9);
    const mins = (step * 17) % 60;
    const timeStr = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

    let emp: 'EMP01' | 'EMP02';
    let horimetro: number;

    if (isEmp02 && p2 < 59) {
      emp = 'EMP02';
      emp02Horimetro += adjEmp02[p2];
      horimetro = Math.round(emp02Horimetro * 10) / 10;
      p2++;
    } else if (p1 < 38) {
      emp = 'EMP01';
      emp01Horimetro += adjEmp01[p1];
      horimetro = Math.round(emp01Horimetro * 10) / 10;
      p1++;
    } else {
      emp = 'EMP02';
      emp02Horimetro += 10.0;
      horimetro = Math.round(emp02Horimetro * 10) / 10;
      p2++;
    }

    const colaborador = shuffledOps[opIdx % shuffledOps.length];
    opIdx++;

    records.push({
      id: `GLP_${dateStr.replace(/-/g, '')}_${String(step + 1).padStart(3, '0')}`,
      data: dateStr,
      horario: timeStr,
      empilhadeira: emp,
      horimetro,
      colaborador,
      custo: STANDARD_BOTIJAO_COST,
      observacao: step % 15 === 0 ? 'Troca preventiva no início do turno' : undefined,
      createdAt: `${dateStr}T${timeStr}:00.000Z`,
    });
  }

  // Sort by date ascending
  return records.sort((a, b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario));
};

export const INITIAL_GLP_RECORDS: GlpExchangeRecord[] = [];



const STORAGE_KEY = 'talos_glp_records_v2';
const EQUIPMENTS_KEY = 'talos_glp_equipments';

export const loadStoredGlpRecords = (): GlpExchangeRecord[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load GLP records from localStorage:', e);
  }
  return INITIAL_GLP_RECORDS;
};

export const saveStoredGlpRecords = (records: GlpExchangeRecord[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch (e) {
    console.error('Failed to save GLP records to localStorage:', e);
  }
};

export const loadStoredEquipments = (): EquipmentInfo[] => {
  try {
    const saved = localStorage.getItem(EQUIPMENTS_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load Equipments from localStorage:', e);
  }
  return DEFAULT_EQUIPMENTS;
};

export const saveStoredEquipments = (equipments: EquipmentInfo[]): void => {
  try {
    localStorage.setItem(EQUIPMENTS_KEY, JSON.stringify(equipments));
  } catch (e) {
    console.error('Failed to save Equipments to localStorage:', e);
  }
};

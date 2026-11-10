import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

// Mock do ambiente de browser caso rode em Node puro
const mockStorage: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => mockStorage[key] || null,
  setItem: (key: string, val: string) => { mockStorage[key] = val; },
  removeItem: (key: string) => { delete mockStorage[key]; },
  clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
};

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = mockLocalStorage;
}

const eventListeners: Record<string, Function[]> = {};
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    addEventListener: (evt: string, fn: Function) => {
      eventListeners[evt] = eventListeners[evt] || [];
      eventListeners[evt].push(fn);
    },
    removeEventListener: (evt: string, fn: Function) => {
      if (eventListeners[evt]) {
        eventListeners[evt] = eventListeners[evt].filter(f => f !== fn);
      }
    },
    dispatchEvent: (evt: any) => {
      const type = evt?.type;
      if (eventListeners[type]) {
        eventListeners[type].forEach(fn => fn(evt));
      }
      return true;
    }
  };
}

if (typeof globalThis.CustomEvent === 'undefined') {
  (globalThis as any).CustomEvent = class CustomEvent {
    type: string;
    detail: any;
    constructor(type: string, params?: any) {
      this.type = type;
      this.detail = params?.detail;
    }
  };
}

import { 
  DEFAULT_NCAC2_COL_WIDTHS, 
  loadStoredNcAc2ColWidths, 
  saveStoredNcAc2ColWidths, 
  STORAGE_KEY_NCAC2_COL_WIDTHS,
  subscribeNcAc2ColWidths,
  fetchNcAc2ColWidthsFromFirestore
} from '../src/services/ncAc2Data';

describe('Redimensionamento de Colunas Estilo Excel - Admin e Persistência Global', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('1. DEFAULT_NCAC2_COL_WIDTHS deve possuir todas as 10 colunas homologadas da tabela', () => {
    const requiredCols = [
      'data',
      'idTitulo',
      'emitente',
      'destino',
      'origem',
      'gravidade',
      'status',
      'plano',
      'eficacia',
      'acoes'
    ];

    for (const col of requiredCols) {
      expect(DEFAULT_NCAC2_COL_WIDTHS[col as keyof typeof DEFAULT_NCAC2_COL_WIDTHS]).toBeGreaterThan(0);
    }
  });

  it('2. loadStoredNcAc2ColWidths deve retornar os valores padrão quando não houver cache', () => {
    const widths = loadStoredNcAc2ColWidths();
    expect(widths).toEqual(DEFAULT_NCAC2_COL_WIDTHS);
  });

  it('3. saveStoredNcAc2ColWidths deve persistir no localStorage e disparar evento customizado de janela', () => {
    let eventFired = false;
    let eventDetail: any = null;

    const listener = (e: any) => {
      eventFired = true;
      eventDetail = e.detail;
    };

    window.addEventListener('capri_ncac2_col_widths_updated', listener);

    const customWidths = {
      ...DEFAULT_NCAC2_COL_WIDTHS,
      data: 110,
      idTitulo: 420
    };

    saveStoredNcAc2ColWidths(customWidths, false);

    expect(eventFired).toBe(true);
    expect(eventDetail?.data).toBe(110);
    expect(eventDetail?.idTitulo).toBe(420);

    const savedRaw = localStorage.getItem(STORAGE_KEY_NCAC2_COL_WIDTHS);
    expect(savedRaw).toBeTruthy();
    const saved = JSON.parse(savedRaw!);
    expect(saved.data).toBe(110);
    expect(saved.idTitulo).toBe(420);

    window.removeEventListener('capri_ncac2_col_widths_updated', listener);
  });

  it('4. Funções de sincronização global com Firestore devem existir e estar exportadas', () => {
    expect(typeof fetchNcAc2ColWidthsFromFirestore).toBe('function');
    expect(typeof subscribeNcAc2ColWidths).toBe('function');
  });

  it('5. NcAc2ListaMestreTab.tsx deve condicionar renderResizer e botões de ajuste exclusivamente ao Admin', () => {
    const filePath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    // Verifica que isAdmin verifica role e isWilianUser
    expect(content).toContain('isAdmin');
    expect(content).toContain('isWilianUser');
    expect(content).toContain('if (!isAdmin) return null;');

    // Verifica que cursor-col-resize está presente no renderResizer
    expect(content).toContain('cursor-col-resize');
    expect(content).toContain('handleStartResize');
    expect(content).toContain('handleResetColWidth');
    expect(content).toContain('handleResetAllColWidths');

    // Verifica que as larguras dinâmicas colWidths são aplicadas nos elementos
    expect(content).toContain('colWidths.data');
    expect(content).toContain('colWidths.idTitulo');
    expect(content).toContain('colWidths.emitente');
    expect(content).toContain('colWidths.destino');
    expect(content).toContain('colWidths.origem');
    expect(content).toContain('colWidths.gravidade');
    expect(content).toContain('colWidths.status');
    expect(content).toContain('colWidths.plano');
    expect(content).toContain('colWidths.eficacia');
    expect(content).toContain('colWidths.acoes');

    // Verifica que a sincronização remota subscribeNcAc2ColWidths é chamada no useEffect
    expect(content).toContain('subscribeNcAc2ColWidths');
    expect(content).toContain('fetchNcAc2ColWidthsFromFirestore');
    expect(content).toContain('saveStoredNcAc2ColWidths');
  });
});

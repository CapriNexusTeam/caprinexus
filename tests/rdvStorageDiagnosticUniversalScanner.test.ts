// tests/rdvStorageDiagnosticUniversalScanner.test.ts
// Validação do Scanner Universal de Storage do Navegador (localStorage, sessionStorage, parsing e normalização de RDV)

import { describe, it, expect, beforeEach } from 'vitest';
import {
  isPotentialRdvObject,
  normalizeLegacyRdvObject,
  extractRdvsFromParsedJson,
  scanAllBrowserStorageForRdvs,
  parseRdvJsonBackup
} from '../src/components/rdv/services/rdvService';

describe('Scanner Universal de Armazenamento e Diagnóstico RDV', () => {
  beforeEach(() => {
    const storageMap = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => storageMap.get(k) || null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
      removeItem: (k: string) => storageMap.delete(k),
      clear: () => storageMap.clear(),
      key: (i: number) => Array.from(storageMap.keys())[i] || null,
      get length() { return storageMap.size; }
    };

    (globalThis as any).window = {
      localStorage: fakeStorage,
      sessionStorage: fakeStorage
    };
    (globalThis as any).localStorage = fakeStorage;
    (globalThis as any).sessionStorage = fakeStorage;
  });

  it('deve identificar corretamente objetos potenciais de RDV por suas propriedades', () => {
    // 1. Objeto oficial
    expect(isPotentialRdvObject({ numRdv: 'RDV 001/2026', distanceKm: 50 })).toBe(true);

    // 2. Objeto legado com kmTotal e colaborador
    expect(isPotentialRdvObject({ kmTotal: 80, colaboradorNome: 'Técnico Teste' })).toBe(true);

    // 3. Objeto legado com quilometragem e destino
    expect(isPotentialRdvObject({ quilometragem: 120, destino: 'Fazenda Modelo' })).toBe(true);

    // 4. Objeto de ordem de serviço geral (não RDV)
    expect(isPotentialRdvObject({ os_numero: 'OS-1029', descricao: 'Troca de rolamento' })).toBe(false);

    // 5. Objeto arbitrário não relacionado
    expect(isPotentialRdvObject({ theme: 'dark', version: '2.0' })).toBe(false);
  });

  it('deve normalizar objetos legados incompletos preenchendo padrões seguros', () => {
    const rawLegacy = {
      data: '20/11/2026',
      motorista: 'João Operador',
      cidade: 'Fazenda Café Nobre',
      km_total: '95',
      motivo: 'Atendimento corretivo'
    };

    const normalized = normalizeLegacyRdvObject(rawLegacy);

    expect(normalized.id).toBeDefined();
    expect(normalized.date).toBe('2026-11-20');
    expect(normalized.collaboratorName).toBe('João Operador');
    expect(normalized.destination).toBe('Fazenda Café Nobre');
    expect(normalized.distanceKm).toBe(95);
    expect(normalized.vehicleType).toBe('Carro');
    expect(normalized.paymentStatus).toBe('PENDING_PAYMENT');
  });

  it('deve extrair lançamentos de estruturas complexas aninhadas em JSON', () => {
    const wrapper = {
      status: 'ok',
      dados: {
        lista_viagens: [
          { data_viagem: '2026-11-15', motorista: 'Pedro', km: 110, destino: 'Pátio 2' },
          { data_viagem: '2026-11-16', motorista: 'Paulo', km: 45, destino: 'Armazém 1' }
        ]
      }
    };

    const items = extractRdvsFromParsedJson(wrapper.dados.lista_viagens, 'test_key');
    expect(items.length).toBe(2);
    expect(items[0].collaboratorName).toBe('Pedro');
    expect(items[0].distanceKm).toBe(110);
    expect(items[1].collaboratorName).toBe('Paulo');
  });

  it('deve escanear todo o localStorage e retornar metadados das chaves encontradas', async () => {
    const ls = (globalThis as any).localStorage;

    // Chave desconhecida com RDVs
    ls.setItem('minhas_viagens_secretas_2026', JSON.stringify([
      { date: '2026-11-10', collaboratorName: 'Técnico 1', distanceKm: 60, destination: 'Origem A' }
    ]));

    // Chave de sistema sem RDV
    ls.setItem('user_preferences_theme', JSON.stringify({ mode: 'dark' }));

    const result = await scanAllBrowserStorageForRdvs();

    expect(result.totalRdvsFound).toBeGreaterThanOrEqual(1);
    expect(result.inspectedEntries.some(e => e.key === 'minhas_viagens_secretas_2026')).toBe(true);
    expect(result.records.some(r => r.collaboratorName === 'Técnico 1')).toBe(true);
  });

  it('deve fazer parse de backup JSON importado com validação e integridade', () => {
    const backupJson = JSON.stringify([
      {
        id: 'rdv-backup-001',
        numRdv: 'RDV 888/2026',
        date: '2026-11-05',
        collaboratorName: 'Operador Backup',
        destination: 'Sede Principal',
        distanceKm: 73
      }
    ]);

    const records = parseRdvJsonBackup(backupJson);
    expect(records.length).toBe(1);
    expect(records[0].id).toBe('rdv-backup-001');
    expect(records[0].collaboratorName).toBe('Operador Backup');
    expect(records[0].distanceKm).toBe(73);
  });
});

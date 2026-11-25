import { describe, it, expect, afterAll } from 'vitest';
import { syncLocalRdvsToRemote, loadStoredRdvRecords } from '../src/components/rdv/services/rdvService';
import { getTursoClient } from '../src/services/tursoService';
import { RdvRecord } from '../src/components/rdv/types/rdv';

describe('Auto-Sincronização de Lançamentos Locais para o Turso libSQL', () => {
  const testId1 = `rdv-sync-test-1-${Date.now()}`;
  const testId2 = `rdv-sync-test-2-${Date.now()}`;

  const mockLocalRecord1: RdvRecord = {
    id: testId1,
    numRdv: 'RDV 901/2026',
    date: '2026-11-20',
    collaboratorId: 'colab_sync_01',
    collaboratorName: 'COLABORADOR SYNC TESTE 1',
    collaboratorRole: 'Técnico de Manutenção',
    collaboratorDepartment: 'Manutenção',
    destination: 'Fazenda Santa Tereza',
    distanceKm: 85,
    vehicleOwnership: 'PROPRIO',
    vehicleType: 'Carro',
    vehicle: 'Carro (Veículo Próprio)',
    reason: 'Atendimento técnico emergencial',
    paymentStatus: 'PENDING_PAYMENT',
    createdAt: '2026-11-20T10:00:00.000Z',
    createdBy: 'pedro.silverio'
  };

  const mockLocalRecord2: RdvRecord = {
    id: testId2,
    numRdv: 'RDV 902/2026',
    date: '2026-11-21',
    collaboratorId: 'colab_sync_02',
    collaboratorName: 'COLABORADOR SYNC TESTE 2',
    collaboratorRole: 'Especialista Mecânico',
    collaboratorDepartment: 'Manutenção',
    destination: 'Unidade de Beneficiamento',
    distanceKm: 42,
    vehicleOwnership: 'PROPRIO',
    vehicleType: 'Moto',
    vehicle: 'Moto',
    reason: 'Manutenção preventiva',
    paymentStatus: 'PAID',
    createdAt: '2026-11-21T14:30:00.000Z',
    createdBy: 'pedro.silverio'
  };

  afterAll(async () => {
    const client = getTursoClient();
    if (client) {
      await client.execute({
        sql: 'DELETE FROM rdv_records WHERE id IN (?, ?)',
        args: [testId1, testId2]
      });
    }
  });

  it('deve identificar registros locais ausentes no Turso e sincronizar com sucesso', async () => {
    const local = [mockLocalRecord1, mockLocalRecord2];
    const remote: RdvRecord[] = [];

    const result = await syncLocalRdvsToRemote(local, remote, {
      role: 'admin',
      username: 'pedro.silverio'
    });

    expect(result.syncedCount).toBe(2);
    expect(result.errors.length).toBe(0);

    // Valida no Turso diretamente
    const client = getTursoClient();
    expect(client).toBeDefined();
    if (client) {
      const rs = await client.execute({
        sql: 'SELECT * FROM rdv_records WHERE id IN (?, ?)',
        args: [testId1, testId2]
      });
      expect(rs.rows.length).toBe(2);
      const row1 = rs.rows.find((r: any) => String(r.id) === testId1);
      expect(row1).toBeDefined();
      expect(String(row1?.collaborator_name)).toBe('COLABORADOR SYNC TESTE 1');
      expect(Number(row1?.distance_km)).toBe(85);
    }
  });

  it('não deve reenviar registros que já existem no Turso (evita duplicidade)', async () => {
    const local = [mockLocalRecord1, mockLocalRecord2];
    const remote = [mockLocalRecord1, mockLocalRecord2];

    const result = await syncLocalRdvsToRemote(local, remote, {
      role: 'admin',
      username: 'pedro.silverio'
    });

    expect(result.syncedCount).toBe(0);
  });

  it('deve carregar e deduplicar registros locais de múltiplas chaves históricas do localStorage', () => {
    const storageMap = new Map<string, string>();
    const fakeLocalStorage = {
      getItem: (k: string) => storageMap.get(k) || null,
      setItem: (k: string, v: string) => storageMap.set(k, v),
      removeItem: (k: string) => storageMap.delete(k),
      clear: () => storageMap.clear()
    };
    (globalThis as any).localStorage = fakeLocalStorage;

    fakeLocalStorage.setItem('talos_rdv_records_v1', JSON.stringify([mockLocalRecord1]));
    fakeLocalStorage.setItem('caprinexus_rdv_records', JSON.stringify([mockLocalRecord1, mockLocalRecord2]));

    const records = loadStoredRdvRecords();

    expect(records.length).toBe(2);
    expect(records.some((r: any) => r.id === testId1)).toBe(true);
    expect(records.some((r: any) => r.id === testId2)).toBe(true);
  });
});

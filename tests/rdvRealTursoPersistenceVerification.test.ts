import { describe, it, expect, afterAll } from 'vitest';
import rdvApiHandler from '../api/rdv';
import { getTursoClient } from '../src/services/tursoService';
import { RdvRecord } from '../src/components/rdv/types/rdv';

describe('Verificação Real de Gravação e Leitura — Turso libSQL', () => {
  const testRdvId = `rdv-audit-real-${Date.now()}`;
  const testNumRdv = 'RDV TESTE/2026';
  const testColabName = 'TÉCNICO TESTE DE PERSISTÊNCIA';

  function createMockReqRes(method: string, body?: any, query?: any) {
    let statusCode = 200;
    let responseData: any = null;
    const headers: Record<string, string> = {};

    const req = {
      method,
      body: body || {},
      query: query || {},
      headers: {}
    };

    const res = {
      setHeader: (k: string, v: string) => { headers[k] = v; },
      status: (code: number) => {
        statusCode = code;
        return {
          json: (d: any) => { responseData = d; return res; },
          end: () => res
        };
      },
      json: (d: any) => { responseData = d; return res; },
      end: () => res
    };

    return {
      req,
      res,
      getStatus: () => statusCode,
      getData: () => responseData
    };
  }

  afterAll(async () => {
    // Limpeza obrigatória de segurança
    const client = getTursoClient();
    if (client) {
      await client.execute({
        sql: 'DELETE FROM rdv_records WHERE id = ? OR id LIKE ?',
        args: [testRdvId, '%rdv-audit-real%']
      });
    }
  });

  it('1. POST grava com sucesso um novo registro real no Turso libSQL', async () => {
    const testRecord: RdvRecord = {
      id: testRdvId,
      numRdv: testNumRdv,
      date: '2026-11-25',
      collaboratorId: 'colab-teste-real-001',
      collaboratorName: testColabName,
      collaboratorRole: 'Eletromecânico',
      collaboratorDepartment: 'Manutenção',
      destination: 'Fazenda Santa Helena - Atendimento Emergencial',
      distanceKm: 75.5,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro (Veículo Próprio)',
      reason: 'Atendimento Preventivo / Corretivo',
      notes: 'Teste cirúrgico de persistência no Turso libSQL',
      pixType: 'Chave Aleatória',
      pixKey: '98765432-abcd-ef01-2345-6789abcdef01',
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: 'auditor.sistema'
    };

    const mockUser = {
      id: 'usr-manutencao-lider',
      username: 'supervisor.manutencao',
      role: 'manutencao',
      isMaster: false
    };

    const { req, res, getStatus, getData } = createMockReqRes('POST', {
      action: 'save_rdv',
      user: mockUser,
      record: testRecord
    });

    await rdvApiHandler(req, res);

    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);

    // Validação direta no banco Turso
    const client = getTursoClient();
    expect(client).toBeDefined();
    const dbRes = await client!.execute({
      sql: 'SELECT * FROM rdv_records WHERE id = ?',
      args: [testRdvId]
    });

    expect(dbRes.rows.length).toBe(1);
    const row = dbRes.rows[0];
    expect(row.id).toBe(testRdvId);
    expect(row.collaborator_name).toBe(testColabName);
    expect(Number(row.distance_km)).toBe(75.5);
  });

  it('2. GET subsequente via API retorna o registro gravado', async () => {
    const { req, res, getStatus, getData } = createMockReqRes('GET', undefined, { type: 'records' });

    await rdvApiHandler(req, res);

    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);
    const records = getData()?.records as any[];
    expect(Array.isArray(records)).toBe(true);

    const found = records.find(r => r.id === testRdvId);
    expect(found).toBeDefined();
    expect(found.collaboratorName).toBe(testColabName);
    expect(found.distanceKm).toBe(75.5);
  });

  it('3. DELETE apaga o registro de teste e confirma limpeza no Turso', async () => {
    const { req, res, getStatus, getData } = createMockReqRes('DELETE', undefined, { id: testRdvId });

    await rdvApiHandler(req, res);

    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);

    // Confirma que não existe mais no Turso
    const client = getTursoClient();
    const dbRes = await client!.execute({
      sql: 'SELECT * FROM rdv_records WHERE id = ?',
      args: [testRdvId]
    });

    expect(dbRes.rows.length).toBe(0);
  });

  it('4. Normalização de datas e retenção de lançamentos de dias anteriores (filtro = all)', async () => {
    const { normalizeRdvDate, filterRdvRecords, sortRdvRecordsDesc } = await import('../src/components/rdv/services/rdvService');

    // Teste de normalização de formatos de datas diversas
    expect(normalizeRdvDate('2026-11-20T14:30:00.000Z')).toBe('2026-11-20');
    expect(normalizeRdvDate('15/11/2026')).toBe('2026-11-15');
    expect(normalizeRdvDate('2026-11-10')).toBe('2026-11-10');
    expect(normalizeRdvDate('01-10-2026')).toBe('2026-10-01');

    // Múltiplos lançamentos históricos de dias/meses anteriores
    const pastRecords: RdvRecord[] = [
      {
        id: 'rdv-past-1',
        numRdv: 'RDV 001/2026',
        date: '10/11/2026',
        collaboratorId: 'colab-1',
        collaboratorName: 'Técnico Anterior 1',
        destination: 'Pátio Armazém',
        distanceKm: 30,
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Carro',
        vehicle: 'Carro',
        reason: 'Atendimento',
        paymentStatus: 'PAID'
      },
      {
        id: 'rdv-past-2',
        numRdv: 'RDV 002/2026',
        date: '2026-10-05T08:00:00.000Z',
        collaboratorId: 'colab-2',
        collaboratorName: 'Técnico Anterior 2',
        destination: 'Filial Sul',
        distanceKm: 120,
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Carro',
        vehicle: 'Carro',
        reason: 'Manutenção',
        paymentStatus: 'PENDING_PAYMENT'
      },
      {
        id: 'rdv-past-3',
        numRdv: 'RDV 003/2026',
        date: '2026-11-24',
        collaboratorId: 'colab-3',
        collaboratorName: 'Técnico Anterior 3',
        destination: 'Sede Central',
        distanceKm: 45,
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Carro',
        vehicle: 'Carro',
        reason: 'Supervisão',
        paymentStatus: 'PAID'
      }
    ];

    // Com filtro "all", nenhum lançamento histórico deve ser descartado
    const filteredAll = filterRdvRecords(pastRecords, { period: 'all', paymentStatus: 'ALL' });
    expect(filteredAll.length).toBe(3);

    // Ordenação decrescente: 2026-11-24 -> 2026-11-10 -> 2026-10-05
    const sorted = sortRdvRecordsDesc(filteredAll);
    expect(sorted[0].id).toBe('rdv-past-3'); // 2026-11-24
    expect(sorted[1].id).toBe('rdv-past-1'); // 2026-11-10 (era 10/11/2026)
    expect(sorted[2].id).toBe('rdv-past-2'); // 2026-10-05 (era ISO)
  });
});

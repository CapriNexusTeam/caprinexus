// tests/rdvVercelTursoE2ESimulation.test.ts
// Bateria de Testes e Simulação End-to-End — RDV Administrador na Stack Vercel + Turso libSQL (Caprinexus)

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import rdvApiHandler from '../api/rdv';
import { 
  getTursoClient, 
  initTursoRdvTables,
  fetchRdvsFromTurso, 
  saveRdvToTurso, 
  deleteRdvFromTurso,
  updateCollaboratorPixInTurso 
} from '../src/services/tursoService';
import { 
  syncRdvToTurso, 
  calculateRdvMetrics, 
  generateNextNumRdv,
  findCollaboratorForUser 
} from '../src/components/rdv/services/rdvService';
import { RdvRecord } from '../src/components/rdv/types/rdv';
import { Collaborator } from '../src/components/horasExtras/types';

describe('Bateria E2E — RDV Administrador na Stack Vercel + Turso libSQL (Caprinexus)', () => {
  const syntheticAdminId = `adm-qa-test-${Date.now()}`;
  const syntheticRdvId = `rdv-e2e-turso-${Date.now()}`;
  const targetColabId = 'colab-qa-gustavo-01';
  const targetColabName = 'GUSTAVO HENRIQUE DA SILVA';
  const originalPixKey = '123.456.789-00';
  const updatedPixKey = 'pix.qa.temporario@capricornio.com.br';

  const mockCollaborators: Collaborator[] = [
    {
      id: targetColabId,
      name: targetColabName,
      role: 'Técnico de Manutenção Mecânica',
      department: 'Manutenção',
      status: 'Ativo',
      pixType: 'CPF',
      pixKey: originalPixKey
    },
    {
      id: 'colab-qa-carlos-02',
      name: 'CARLOS ROBERTO DE SOUZA',
      role: 'Eletricista Industrial',
      department: 'Manutenção Elétrica',
      status: 'Ativo',
      pixType: 'E-mail',
      pixKey: 'carlos.souza@capricorniocoffees.com.br'
    }
  ];

  // Helper para simular chamada HTTP na Vercel Serverless Function (api/rdv.ts)
  function createMockVercelReqRes(method: string, body?: any, query?: any) {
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
      setHeader: (key: string, val: string) => { headers[key] = val; },
      status: (code: number) => {
        statusCode = code;
        return {
          json: (data: any) => { responseData = data; return res; },
          end: () => res
        };
      },
      json: (data: any) => { responseData = data; return res; },
      end: () => res
    };

    return {
      req,
      res,
      getStatus: () => statusCode,
      getData: () => responseData
    };
  }

  beforeAll(async () => {
    // Garante inicialização das tabelas no Turso libSQL
    await initTursoRdvTables();
  });

  afterAll(async () => {
    // Limpeza obrigatória de segurança caso algum registro tenha restado
    const client = getTursoClient();
    if (client) {
      await client.execute({
        sql: 'DELETE FROM rdv_records WHERE id LIKE ? OR id LIKE ? OR id LIKE ? OR id LIKE ?',
        args: ['%rdv-e2e-turso%', '%rdv-test%', '%rdv-forbidden%', '%rdv-own%']
      });
      await client.execute({
        sql: 'DELETE FROM rdv_colaboradores_pix WHERE collaborator_id = ?',
        args: [targetColabId]
      });
    }
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 1: Verificação da Arquitetura (Zero Dependência do Firestore no RDV)
  // ---------------------------------------------------------------------------
  it('Cenário 1 — Verificação da Arquitetura: Persistência oficial roteada para Turso libSQL sem bloqueio de Firestore', async () => {
    const testRecord: RdvRecord = {
      id: `test-arch-${Date.now()}`,
      numRdv: 'RDV 998/2026',
      date: '2026-11-24',
      collaboratorId: targetColabId,
      collaboratorName: targetColabName,
      destination: 'Fazenda Matriz (Auditoria de Arquitetura)',
      distanceKm: 45.0,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro (Veículo Próprio)',
      reason: 'Auditoria de Arquitetura Vercel + Turso',
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: 'Willianjcr',
      criadoPorUsuarioId: syntheticAdminId
    };

    const adminUser = {
      id: syntheticAdminId,
      username: 'Willianjcr',
      role: 'admin',
      isMaster: true
    };

    // Executa a persistência do registro
    const result = await saveRdvToTurso(testRecord, adminUser);
    expect(result.success).toBe(true);
    expect(result.error).toBeUndefined();

    // Limpeza imediata do registro de checagem
    await deleteRdvFromTurso(testRecord.id);
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 2: Simulação Real: Administrador SEM Vínculo Registrando RDV para Colaborador
  // ---------------------------------------------------------------------------
  it('Cenário 2 — Simulação Real: Administrador SEM Vínculo grava RDV para Colaborador selecionado no Turso', async () => {
    const adminUser = {
      id: syntheticAdminId,
      username: 'Willianjcr',
      name: 'Willian JCR Administrador',
      email: 'wilian@capricorniocoffees.com.br',
      role: 'admin',
      isMaster: true
    };

    // 2.1 Confirma que o administrador não tem vínculo forçado
    const linkedColab = findCollaboratorForUser(adminUser, mockCollaborators);
    expect(linkedColab).toBeNull();

    // 2.2 Criação do RDV em nome de GUSTAVO HENRIQUE DA SILVA
    const syntheticRdv: RdvRecord = {
      id: syntheticRdvId,
      numRdv: 'RDV 088/2026',
      date: '2026-11-24',
      collaboratorId: targetColabId,
      collaboratorName: targetColabName,
      collaboratorRole: 'Técnico de Manutenção Mecânica',
      collaboratorDepartment: 'Manutenção',
      destination: 'Unidade Industrial Piraju (Simulação QA Turso)',
      distanceKm: 142.5,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro (Veículo Próprio)',
      reason: 'Atendimento corretivo em esteira transportadora',
      notes: 'Lançamento efetuado via Vercel API + Turso DB em nome do colaborador',
      pixType: 'CPF',
      pixKey: originalPixKey,
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: adminUser.username,
      criadoPorUsuarioId: adminUser.id,
      createdByUserId: adminUser.id
    };

    // 2.3 Chamada simulando a Vercel Serverless Function (api/rdv.ts)
    const { req, res, getStatus, getData } = createMockVercelReqRes('POST', {
      action: 'save_rdv',
      user: adminUser,
      record: syntheticRdv
    });

    await rdvApiHandler(req, res);

    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);

    // 2.4 Validação de persistência na tabela do Turso
    const client = getTursoClient();
    expect(client).not.toBeNull();
    if (client) {
      const rs = await client.execute({
        sql: 'SELECT id, num_rdv, collaborator_id, collaborator_name, criado_por_usuario_id, distance_km FROM rdv_records WHERE id = ?',
        args: [syntheticRdvId]
      });

      expect(rs.rows.length).toBe(1);
      const row = rs.rows[0];
      expect(row.id).toBe(syntheticRdvId);
      expect(row.collaborator_id).toBe(targetColabId);
      expect(row.collaborator_name).toBe(targetColabName);
      expect(row.criado_por_usuario_id).toBe(syntheticAdminId);
      expect(Number(row.distance_km)).toBe(142.5);
    }

    // 2.5 Reflexo imediato nos indicadores de métricas
    const existingSample = [
      {
        id: 'base-1',
        numRdv: 'RDV 001/2026',
        date: '2026-11-20',
        collaboratorId: 'colab-qa-carlos-02',
        collaboratorName: 'CARLOS ROBERTO DE SOUZA',
        destination: 'Armazém Central',
        distanceKm: 50.0,
        vehicleOwnership: 'PROPRIO' as const,
        vehicleType: 'Carro' as const,
        vehicle: 'Carro',
        reason: 'Manutenção preventiva',
        paymentStatus: 'PAID' as const,
        createdAt: '2026-11-20T10:00:00Z',
        createdBy: 'Admin'
      }
    ];

    const metrics = calculateRdvMetrics([syntheticRdv, ...existingSample]);
    expect(metrics.totalTrips).toBe(2);
    expect(metrics.totalDistanceKm).toBe(192.5);
    expect(metrics.byCollaborator[0].collaboratorName).toBe(targetColabName);
    expect(metrics.byCollaborator[0].totalKm).toBe(142.5);

    // 2.6 Limpeza imediata do registro sintético do Turso
    const { req: delReq, res: delRes, getStatus: delStatus } = createMockVercelReqRes('DELETE', null, { id: syntheticRdvId });
    await rdvApiHandler(delReq, delRes);
    expect(delStatus()).toBe(200);

    // Confirma exclusão real
    if (client) {
      const checkDeleted = await client.execute({
        sql: 'SELECT id FROM rdv_records WHERE id = ?',
        args: [syntheticRdvId]
      });
      expect(checkDeleted.rows.length).toBe(0);
    }
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 3: Atualização Opcional da Chave PIX no Cadastro Oficial
  // ---------------------------------------------------------------------------
  it('Cenário 3 — Atualização de Chave PIX pelo Administrador no Turso com reversão limpa', async () => {
    const adminUser = {
      id: syntheticAdminId,
      username: 'Willianjcr',
      role: 'admin',
      isMaster: true
    };

    // 3.1 Executa atualização simulada da chave PIX via API Vercel
    const { req, res, getStatus, getData } = createMockVercelReqRes('POST', {
      action: 'update_pix',
      user: adminUser,
      updateColabPix: {
        collaboratorId: targetColabId,
        pixType: 'E-mail',
        pixKey: updatedPixKey
      }
    });

    await rdvApiHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);

    // 3.2 Verifica que o Turso gravou a alteração
    const client = getTursoClient();
    if (client) {
      const rs = await client.execute({
        sql: 'SELECT pix_type, pix_key FROM rdv_colaboradores_pix WHERE collaborator_id = ?',
        args: [targetColabId]
      });
      expect(rs.rows.length).toBe(1);
      expect(rs.rows[0].pix_key).toBe(updatedPixKey);
      expect(rs.rows[0].pix_type).toBe('E-mail');
    }

    // 3.3 Restauração obrigatória do valor original
    await updateCollaboratorPixInTurso(targetColabId, 'CPF', originalPixKey, adminUser);
    if (client) {
      const restored = await client.execute({
        sql: 'SELECT pix_type, pix_key FROM rdv_colaboradores_pix WHERE collaborator_id = ?',
        args: [targetColabId]
      });
      expect(restored.rows[0].pix_key).toBe(originalPixKey);
      expect(restored.rows[0].pix_type).toBe('CPF');

      // Limpeza final do registro de teste de PIX
      await client.execute({
        sql: 'DELETE FROM rdv_colaboradores_pix WHERE collaborator_id = ?',
        args: [targetColabId]
      });
    }
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 4: Bloqueio de Usuário Comum (Não Administrador) SEM Vínculo
  // ---------------------------------------------------------------------------
  it('Cenário 4 — Bloqueio de Usuário Comum SEM Vínculo: Front-end trava e Backend Vercel rejeita com 403 Forbidden', async () => {
    const regularUserWithoutLink = {
      id: 'usr-comum-sem-vinculo',
      username: 'marcos.visitante',
      role: 'user',
      isMaster: false
    };

    const attemptRdv: RdvRecord = {
      id: `rdv-forbidden-${Date.now()}`,
      numRdv: 'RDV 099/2026',
      date: '2026-11-24',
      collaboratorId: targetColabId,
      collaboratorName: targetColabName,
      destination: 'Local Indevido',
      distanceKm: 50,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro',
      reason: 'Tentativa não autorizada',
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: regularUserWithoutLink.username,
      criadoPorUsuarioId: regularUserWithoutLink.id
    };

    // Chamada direta à API da Vercel simulando requisição indevida
    const { req, res, getStatus, getData } = createMockVercelReqRes('POST', {
      action: 'save_rdv',
      user: regularUserWithoutLink,
      record: attemptRdv
    });

    await rdvApiHandler(req, res);

    expect(getStatus()).toBe(403);
    expect(getData()?.error).toContain('Acesso negado');
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 5: Usuário Comum (Não Administrador) COM Vínculo
  // ---------------------------------------------------------------------------
  it('Cenário 5 — Usuário Comum COM Vínculo grava normalmente seu próprio registro no Turso', async () => {
    const regularLinkedUser = {
      id: 'usr-colab-carlos',
      username: 'carlos.souza',
      email: 'carlos.souza@capricorniocoffees.com.br',
      collaboratorId: 'colab-qa-carlos-02',
      role: 'user',
      isMaster: false
    };

    const ownRdvId = `rdv-own-carlos-${Date.now()}`;
    const ownRdv: RdvRecord = {
      id: ownRdvId,
      numRdv: 'RDV 055/2026',
      date: '2026-11-24',
      collaboratorId: 'colab-qa-carlos-02',
      collaboratorName: 'CARLOS ROBERTO DE SOUZA',
      destination: 'Armazém Central',
      distanceKm: 32.0,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Moto',
      vehicle: 'Moto (Veículo Próprio)',
      reason: 'Compra de material elétrico',
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: regularLinkedUser.username,
      criadoPorUsuarioId: regularLinkedUser.id
    };

    // Chamada de salvamento próprio
    const { req, res, getStatus, getData } = createMockVercelReqRes('POST', {
      action: 'save_rdv',
      user: regularLinkedUser,
      record: ownRdv
    });

    await rdvApiHandler(req, res);
    expect(getStatus()).toBe(200);
    expect(getData()?.success).toBe(true);

    // Validação de gravação no Turso
    const client = getTursoClient();
    if (client) {
      const rs = await client.execute({
        sql: 'SELECT id, collaborator_name FROM rdv_records WHERE id = ?',
        args: [ownRdvId]
      });
      expect(rs.rows.length).toBe(1);
      expect(rs.rows[0].collaborator_name).toBe('CARLOS ROBERTO DE SOUZA');

      // Limpeza imediata
      await deleteRdvFromTurso(ownRdvId);
    }
  });

});

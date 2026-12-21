import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@libsql/client', () => ({
  createClient: () => (globalThis as any).__CAPRI_DV_MOCK_TURSO__
}));

vi.mock('@libsql/client/web', () => ({
  createClient: () => (globalThis as any).__CAPRI_DV_MOCK_TURSO__
}));

vi.mock('../api/_lib/tursoClient', () => ({
  getServerTursoConfig: () => ({
    url: 'libsql://mock-caprinexus.turso.io',
    authToken: 'mock-token'
  }),
  getSharedTursoClient: () => (globalThis as any).__CAPRI_DV_MOCK_TURSO__
}));

vi.mock('../api/_lib/tursoClient.js', () => ({
  getServerTursoConfig: () => ({
    url: 'libsql://mock-caprinexus.turso.io',
    authToken: 'mock-token'
  }),
  getSharedTursoClient: () => (globalThis as any).__CAPRI_DV_MOCK_TURSO__
}));

import despesasViagemHandler from '../api/despesas-viagem';
import rdvHandler from '../api/rdv';
import tursoHandler from '../api/turso';
import usersHandler from '../api/users';
import { signSessionToken } from '../api/_lib/authMiddleware';

process.env.CAPRI_SESSION_SECRET = process.env.CAPRI_SESSION_SECRET || 'caprinexus_test_session_secret_2026';
import {
  fetchDespesasViagemFromApi,
  saveDespesasViagemToApi,
  updateDespesasViagemInApi,
  deleteDespesasViagemFromApi
} from '../src/services/despesasViagemService';
import { normalizeEntryDateToISO } from '../src/services/tursoService';
import { fetchSystemAuditLogsFromTurso } from '../src/services/systemLogService';
import { saveUserAvatar, fetchUserAvatarFromTurso } from '../src/services/avatarStorage';

const memoryStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (k in memoryStorage ? memoryStorage[k] : null),
    setItem: (k: string, v: string) => {
      memoryStorage[k] = String(v);
    },
    removeItem: (k: string) => {
      delete memoryStorage[k];
    },
    clear: () => {
      for (const k of Object.keys(memoryStorage)) delete memoryStorage[k];
    }
  };
}

if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {}
  };
}

function createMockRes() {
  const res: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as any,
    setHeader(k: string, v: string) {
      this.headers[k] = v;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    }
  };
  return res;
}

function encodeUserHeader(user: Record<string, any>) {
  return encodeURIComponent(JSON.stringify(user));
}

function createStatefulMockTurso() {
  const users = new Map<string, any>();
  const capriUsers = new Map<string, any>();
  const dvRelatorios = new Map<string, any>();
  const dvItens = new Map<string, any>();
  const collectionDocs = new Map<string, any>();
  const rdvRecords = new Map<string, any>();
  const userPreferences = new Map<string, any>();
  const systemAuditLogs = new Map<string, any>();
  const legacyAuditLogs = new Map<string, any>();

  const seedUser = (u: {
    id: string;
    username: string;
    email: string;
    name: string;
    role: string;
    isMaster?: boolean;
    permissions?: Record<string, string[]>;
    allowedModules?: string[];
    specialCapabilities?: string[];
    rdvAccess?: Record<string, boolean>;
  }) => {
    const raw = JSON.stringify({
      id: u.id,
      username: u.username,
      email: u.email,
      name: u.name,
      role: u.role,
      isMaster: Boolean(u.isMaster),
      status: 'Ativo',
      permissions: u.permissions || {},
      allowedModules: u.allowedModules || [],
      specialCapabilities: u.specialCapabilities || [],
      rdvAccess: u.rdvAccess || {}
    });
    users.set(u.id, {
      id: u.id,
      username: u.username,
      email: u.email,
      name: u.name,
      role: u.role,
      active: 1,
      permissions_json: JSON.stringify(u.permissions || {}),
      special_capabilities: JSON.stringify(u.specialCapabilities || []),
      raw_data: raw,
      updated_at: '2026-12-10T10:00:00.000Z'
    });
    capriUsers.set(u.id, {
      id: u.id,
      username: u.username,
      email: u.email,
      name: u.name,
      display_name: u.name,
      role: u.role,
      status: 'Ativo',
      permissions: JSON.stringify(u.permissions || {}),
      allowed_modules: JSON.stringify(u.allowedModules || []),
      special_capabilities: JSON.stringify(u.specialCapabilities || []),
      rdv_access: JSON.stringify(u.rdvAccess || {}),
      raw_data: raw,
      updated_at: '2026-12-10T10:00:00.000Z'
    });
  };

  seedUser({
    id: 'master-dev-id',
    username: 'developments',
    email: 'developments@capricorniocoffees.com.br',
    name: 'CapriNexus Admin (Developments)',
    role: 'admin',
    isMaster: true
  });

  seedUser({
    id: 'user-viajante-1',
    username: 'viajante.teste',
    email: 'viajante.teste@capricorniocoffees.com.br',
    name: 'Viajante Teste',
    role: 'operador',
    permissions: { despesas_viagem: ['view', 'create'] },
    allowedModules: ['despesas_viagem'],
    specialCapabilities: ['despesas_viagem_viajante'],
    rdvAccess: { viajante: true, financeiro: false }
  });

  seedUser({
    id: 'user-fin-1',
    username: 'financeiro.teste',
    email: 'financeiro.teste@capricorniocoffees.com.br',
    name: 'Financeiro Teste',
    role: 'operador',
    permissions: { despesas_viagem: ['view', 'validate', 'approve'] },
    allowedModules: ['despesas_viagem', 'despesas_aprovar'],
    specialCapabilities: ['despesas_aprovar'],
    rdvAccess: { viajante: false, financeiro: true }
  });

  userPreferences.set('developments@capricorniocoffees.com.br', {
    user_email: 'developments@capricorniocoffees.com.br',
    favorites: JSON.stringify(['despesas_viagem', 'boletim_producao']),
    avatar_config: null,
    updated_at: '2026-12-10T10:00:00.000Z'
  });

  rdvRecords.set('rdv-real-1', { id: 'rdv-real-1', num_rdv: 'RDV-001' });

  // Coleções operacionais existentes (somente leitura na checagem de não-interferência)
  const seedColl = (collection: string, docId: string, payload: Record<string, any>) => {
    collectionDocs.set(`${collection}::${docId}`, {
      collection_name: collection,
      doc_id: docId,
      area: payload.area || null,
      status: payload.status || null,
      created_at: '2026-12-10T10:00:00.000Z',
      updated_at: '2026-12-10T10:00:00.000Z',
      raw_data: JSON.stringify(payload)
    });
  };
  seedColl('boletim_producao', 'bp-1', { id: 'bp-1', data: '05/11/2026', qtddSacas: 120 });
  seedColl('almoxarifado_itens', 'alm-1', { id: 'alm-1', nome: 'Correia', estoqueAtual: 10 });
  seedColl('ordens_servico', 'os-1', { id: 'os-1', numero: 1, status: 'Aberta' });
  seedColl('nc_ac2_records', 'nc-1', { id: 'nc-1', numRegistro: 'NC-001', status: 'ABERTA' });
  seedColl('rebeneficio_guias', 'reb-1', { id: 'reb-1', guia: 'G-001', status: 'Na Fila' });

  systemAuditLogs.set('sys-1', {
    id: 'sys-1',
    timestamp: '2026-12-10T11:00:00.000Z',
    user_id: 'master-dev-id',
    username: 'developments',
    user_name: 'CapriNexus Admin',
    category: 'AUTH',
    level: 'INFO',
    action: 'LOGIN',
    details: 'Sessão ativa',
    metadata_json: '{}'
  });
  legacyAuditLogs.set('leg-1', {
    id: 'leg-1',
    user_email: 'developments@capricorniocoffees.com.br',
    user_role: 'admin',
    action: 'LOGIN',
    created_at: '2026-12-01T09:00:00.000Z',
    raw_data: JSON.stringify({ id: 'leg-1', action: 'LOGIN', createdAt: '2026-12-01T09:00:00.000Z' })
  });

  const execute = async (input: string | { sql: string; args?: any[] }) => {
    const sql = (typeof input === 'string' ? input : input.sql).trim();
    const args = typeof input === 'string' ? [] : input.args || [];
    const upper = sql.toUpperCase();

    if (upper.startsWith('CREATE TABLE') || upper.startsWith('CREATE INDEX') || upper.startsWith('ALTER TABLE')) {
      return { rows: [] };
    }

    if (upper.includes('FROM USERS')) {
      if (upper.includes('WHERE')) {
        const list = Array.from(users.values()).filter(r =>
          args.some(a => a && [r.id, r.username, r.email].map(v => String(v || '').toLowerCase()).includes(String(a).toLowerCase()))
        );
        return { rows: list };
      }
      return { rows: Array.from(users.values()) };
    }

    if (upper.includes('FROM CAPRI_USERS')) {
      if (upper.includes('WHERE')) {
        const list = Array.from(capriUsers.values()).filter(r =>
          args.some(a => a && [r.id, r.username, r.email].map(v => String(v || '').toLowerCase()).includes(String(a).toLowerCase()))
        );
        return { rows: list };
      }
      return { rows: Array.from(capriUsers.values()) };
    }

    if (upper.startsWith('UPDATE USERS')) {
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.startsWith('INSERT INTO CAPRI_USERS')) {
      const id = String(args[0]);
      capriUsers.set(id, { id, username: args[1], email: args[2], raw_data: args[11] });
      return { rows: [], rowsAffected: 1 };
    }

    // despesas_viagem_relatorios
    if (upper.includes('INSERT INTO DESPESAS_VIAGEM_RELATORIOS')) {
      const [id, code, usuarioId, collaboratorUsername, employeeEmail, status, dataInicio, createdAt, updatedAt, rawData] = args;
      dvRelatorios.set(String(id), {
        id,
        code,
        usuario_id: usuarioId,
        collaborator_username: collaboratorUsername,
        employee_email: employeeEmail,
        status,
        data_inicio: dataInicio,
        created_at: createdAt,
        updated_at: updatedAt,
        raw_data: rawData
      });
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.startsWith('DELETE FROM DESPESAS_VIAGEM_RELATORIOS')) {
      dvRelatorios.delete(String(args[0] || ''));
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.includes('FROM DESPESAS_VIAGEM_RELATORIOS')) {
      if (upper.includes('WHERE ID = ?')) {
        const found = dvRelatorios.get(String(args[0] || ''));
        return { rows: found ? [found] : [] };
      }
      return { rows: Array.from(dvRelatorios.values()) };
    }

    // despesas_viagem_itens
    if (upper.includes('INSERT INTO DESPESAS_VIAGEM_ITENS')) {
      const [id, relatorioId, tipo, usuarioId, status, dataDespesa, createdAt, updatedAt, rawData] = args;
      dvItens.set(String(id), {
        id,
        relatorio_id: relatorioId,
        tipo,
        usuario_id: usuarioId,
        status,
        data_despesa: dataDespesa,
        created_at: createdAt,
        updated_at: updatedAt,
        raw_data: rawData
      });
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.startsWith('DELETE FROM DESPESAS_VIAGEM_ITENS')) {
      const arg0 = String(args[0] || '');
      if (upper.includes('RELATORIO_ID = ?')) {
        for (const [k, v] of dvItens.entries()) {
          if (v.relatorio_id === arg0) dvItens.delete(k);
        }
      } else {
        dvItens.delete(arg0);
      }
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.includes('FROM DESPESAS_VIAGEM_ITENS')) {
      if (upper.includes('WHERE ID = ?')) {
        const found = dvItens.get(String(args[0] || ''));
        return { rows: found ? [found] : [] };
      }
      return { rows: Array.from(dvItens.values()) };
    }

    // capri_collection_docs
    if (upper.startsWith('DELETE FROM CAPRI_COLLECTION_DOCS')) {
      if (args.length >= 2) {
        collectionDocs.delete(`${args[0]}::${args[1]}`);
      } else if (args.length === 1) {
        for (const [k, v] of collectionDocs.entries()) {
          if (v.doc_id === String(args[0])) collectionDocs.delete(k);
        }
      }
      return { rows: [] };
    }

    if (upper.includes('FROM CAPRI_COLLECTION_DOCS')) {
      const col = String(args[0] || '');
      return { rows: Array.from(collectionDocs.values()).filter(r => r.collection_name === col) };
    }

    // rdv_records (/api/rdv stats)
    if (upper.includes('FROM RDV_RECORDS')) {
      return { rows: [{ total: rdvRecords.size }] };
    }

    // user_preferences
    if (upper.includes('INSERT INTO USER_PREFERENCES')) {
      const email = String(args[0] || '').toLowerCase();
      const existing = userPreferences.get(email) || { user_email: email, favorites: null };
      userPreferences.set(email, { ...existing, avatar_config: args[1], updated_at: args[2] });
      return { rows: [] };
    }
    if (upper.includes('FROM USER_PREFERENCES')) {
      return { rows: args.map(a => userPreferences.get(String(a || '').toLowerCase())).filter(Boolean) };
    }

    // logs
    if (upper.includes('FROM SYSTEM_AUDIT_LOGS')) {
      return { rows: Array.from(systemAuditLogs.values()) };
    }
    if (upper.includes('FROM AUDIT_LOGS')) {
      return { rows: Array.from(legacyAuditLogs.values()) };
    }

    return { rows: [] };
  };

  return {
    client: {
      execute,
      batch: async (stmts: any[]) => Promise.all(stmts.map(s => execute(s)))
    },
    dvRelatorios,
    dvItens,
    userPreferences
  };
}

let activeMock = createStatefulMockTurso();
(globalThis as any).__CAPRI_DV_MOCK_TURSO__ = {
  execute: (input: any) => activeMock.client.execute(input),
  batch: (stmts: any[]) => activeMock.client.batch(stmts)
};

describe('Regressão Completa Pós-Integração — Despesas de Viagem (#/despesas-viagem) e Módulos Críticos', () => {
  let mockTurso: ReturnType<typeof createStatefulMockTurso>;

  beforeEach(() => {
    localStorage.clear();
    mockTurso = createStatefulMockTurso();
    activeMock = mockTurso;
    process.env.TURSO_DATABASE_URL = 'libsql://mock-caprinexus.turso.io';
    process.env.TURSO_AUTH_TOKEN = 'mock-token';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function installFetchRouter(handler: any) {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async (url: any, init?: any) => {
      const urlStr = String(url || '');
      const qs = urlStr.includes('?') ? urlStr.split('?')[1] : '';
      const query: Record<string, string> = {};
      if (qs) {
        new URLSearchParams(qs).forEach((v, k) => {
          query[k] = v;
        });
      }
      const req: any = {
        method: init?.method || 'GET',
        headers: init?.headers || {},
        query,
        body: init?.body ? JSON.parse(init.body) : undefined
      };
      const res = createMockRes();
      await handler(req, res);
      return {
        ok: res.statusCode >= 200 && res.statusCode < 300,
        status: res.statusCode,
        json: async () => res.body
      } as any;
    }) as any;
    return () => {
      globalThis.fetch = origFetch;
    };
  }

  // =========================================================================
  // 1. MÓDULO DESPESAS DE VIAGEM (api/despesas-viagem.ts + despesasViagemService.ts)
  // =========================================================================
  describe('1. Despesas de Viagem (api/despesas-viagem.ts + Service)', () => {
    it('Rejeita requisições sem autenticação com 401 Unauthorized', async () => {
      const res = createMockRes();
      await despesasViagemHandler({ method: 'GET', headers: {}, query: {} } as any, res);
      expect(res.statusCode).toBe(401);
    });

    it('Ciclo CRUD completo no Turso (is_test: true), idempotência no upsert e limpeza total no DELETE', async () => {
      localStorage.setItem(
        'talos_auth_user_v2',
        JSON.stringify({
          id: 'user-viajante-1',
          username: 'viajante.teste',
          email: 'viajante.teste@capricorniocoffees.com.br',
          role: 'operador'
        })
      );
      localStorage.setItem(
        'capri_session_token_v1',
        signSessionToken({
          id: 'user-viajante-1',
          username: 'viajante.teste',
          email: 'viajante.teste@capricorniocoffees.com.br',
          role: 'operador'
        })
      );

      const restoreFetch = installFetchRouter(despesasViagemHandler);
      try {
        const testRdv: any = {
          id: 'rdv_test_qa_1',
          code: 'RDV-TEST-001',
          employeeName: 'Viajante Teste',
          employeeEmail: 'viajante.teste@capricorniocoffees.com.br',
          destination: 'Guaxupé - MG',
          purpose: 'Auditoria QA',
          startDate: '2026-12-10',
          endDate: '2026-12-11',
          status: 'Em preenchimento',
          advanceAmount: 500,
          totalExpenses: 150,
          totalMileage: 0,
          balance: 350,
          is_test: true
        };
        const testExpense: any = {
          id: 'exp_test_qa_1',
          rdvId: 'rdv_test_qa_1',
          date: '2026-12-10',
          establishment: 'Posto Teste QA',
          category: 'Combustível',
          paymentMethod: 'Recurso Próprio',
          totalAmount: 150,
          currency: 'BRL',
          verificationStatus: 'Pendente',
          is_test: true
        };

        // 1. POST (criar)
        const post1 = await saveDespesasViagemToApi({ relatorio: testRdv, expense: testExpense });
        expect(post1.success).toBe(true);

        // 2. Idempotência (re-POST com mesmo ID não pode duplicar)
        const post2 = await saveDespesasViagemToApi({ relatorio: testRdv, expense: testExpense });
        expect(post2.success).toBe(true);
        expect(mockTurso.dvRelatorios.size).toBe(1);
        expect(mockTurso.dvItens.size).toBe(1);

        // 3. GET (listar e conferir)
        const snapshot = await fetchDespesasViagemFromApi();
        expect(snapshot.rdvs.some(r => r.id === 'rdv_test_qa_1' && (r as any).is_test === true)).toBe(true);
        expect(snapshot.expenses.some(e => e.id === 'exp_test_qa_1' && e.totalAmount === 150)).toBe(true);

        // 4. PUT (atualizar despesa e relatório)
        await updateDespesasViagemInApi({
          relatorio: { ...testRdv, destination: 'Varginha - MG', totalExpenses: 220 },
          expense: { ...testExpense, totalAmount: 220 }
        });
        const afterPut = await fetchDespesasViagemFromApi({ id: 'rdv_test_qa_1' });
        expect(afterPut.rdvs[0]?.destination).toBe('Varginha - MG');
        expect(afterPut.expenses[0]?.totalAmount).toBe(220);

        // 5. DELETE (limpeza obrigatória)
        await deleteDespesasViagemFromApi('rdv_test_qa_1', 'relatorio');
        expect(mockTurso.dvRelatorios.size).toBe(0);
        expect(mockTurso.dvItens.size).toBe(0);
      } finally {
        restoreFetch();
      }
    });

    it('Segregação RBAC: Viajante recebe 403 ao tentar aprovar relatório; Financeiro conclui com 200 OK', async () => {
      // Seed do relatório de teste
      await despesasViagemHandler(
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${signSessionToken({
              id: 'user-viajante-1',
              username: 'viajante.teste',
              email: 'viajante.teste@capricorniocoffees.com.br',
              role: 'operador'
            })}`,
            'x-capri-user': encodeUserHeader({
              id: 'user-viajante-1',
              username: 'viajante.teste',
              email: 'viajante.teste@capricorniocoffees.com.br'
            })
          },
          body: {
            relatorio: {
              id: 'rdv_test_rbac_1',
              employeeEmail: 'viajante.teste@capricorniocoffees.com.br',
              status: 'Aguardando aprovação',
              is_test: true
            }
          }
        } as any,
        createMockRes()
      );

      // Viajante tenta aprovar -> 403 Forbidden
      const travRes = createMockRes();
      await despesasViagemHandler(
        {
          method: 'PUT',
          headers: {
            authorization: `Bearer ${signSessionToken({
              id: 'user-viajante-1',
              username: 'viajante.teste',
              email: 'viajante.teste@capricorniocoffees.com.br',
              role: 'operador'
            })}`,
            'x-capri-user': encodeUserHeader({
              id: 'user-viajante-1',
              username: 'viajante.teste',
              email: 'viajante.teste@capricorniocoffees.com.br'
            })
          },
          body: {
            action: 'conferir',
            relatorio: {
              id: 'rdv_test_rbac_1',
              employeeEmail: 'viajante.teste@capricorniocoffees.com.br',
              status: 'Aprovado',
              is_test: true
            }
          }
        } as any,
        travRes
      );
      expect(travRes.statusCode).toBe(403);

      // Financeiro aprova -> 200 OK
      const finRes = createMockRes();
      await despesasViagemHandler(
        {
          method: 'PUT',
          headers: {
            authorization: `Bearer ${signSessionToken({
              id: 'user-fin-1',
              username: 'financeiro.teste',
              email: 'financeiro.teste@capricorniocoffees.com.br',
              role: 'operador'
            })}`,
            'x-capri-user': encodeUserHeader({
              id: 'user-fin-1',
              username: 'financeiro.teste',
              email: 'financeiro.teste@capricorniocoffees.com.br'
            })
          },
          body: {
            action: 'conferir',
            relatorio: {
              id: 'rdv_test_rbac_1',
              employeeEmail: 'viajante.teste@capricorniocoffees.com.br',
              status: 'Aprovado',
              approvedBy: 'Financeiro Teste',
              is_test: true
            }
          }
        } as any,
        finRes
      );
      expect(finRes.statusCode).toBe(200);

      // Limpeza do registro de teste (como financeiro/admin)
      const delRes = createMockRes();
      await despesasViagemHandler(
        {
          method: 'DELETE',
          headers: {
            authorization: `Bearer ${signSessionToken({
              id: 'master-dev-id',
              username: 'developments',
              email: 'developments@capricorniocoffees.com.br',
              role: 'admin'
            })}`,
            'x-capri-user': encodeUserHeader({
              id: 'master-dev-id',
              username: 'developments',
              email: 'developments@capricorniocoffees.com.br'
            })
          },
          query: { id: 'rdv_test_rbac_1', type: 'relatorio' }
        } as any,
        delRes
      );
      expect(delRes.statusCode).toBe(200);
      expect(mockTurso.dvRelatorios.size).toBe(0);
    });
  });

  // =========================================================================
  // 2. NÃO-INTERFERÊNCIA NOS DEMAIS MÓDULOS CRÍTICOS
  // =========================================================================
  describe('2. Não-Interferência nos Demais Módulos Críticos', () => {
    it('Admin Master (@developments) mantém acesso total em /api/users e preserva avatar_config + favorites', async () => {
      const usersRes = createMockRes();
      await usersHandler(
        {
          method: 'PUT',
          headers: {
            authorization: `Bearer ${signSessionToken({
              id: 'master-dev-id',
              username: 'developments',
              email: 'developments@capricorniocoffees.com.br',
              role: 'admin'
            })}`,
            'x-capri-user': encodeUserHeader({
              id: 'master-dev-id',
              username: 'developments',
              email: 'developments@capricorniocoffees.com.br',
              role: 'admin',
              isMaster: true
            })
          },
          body: {
            id: 'user-viajante-1',
            username: 'viajante.teste',
            allowedModules: ['despesas_viagem']
          }
        } as any,
        usersRes
      );
      expect(usersRes.statusCode).toBe(200);

      localStorage.setItem(
        'talos_auth_user_v2',
        JSON.stringify({
          id: 'master-dev-id',
          username: 'developments',
          email: 'developments@capricorniocoffees.com.br',
          role: 'admin',
          isMaster: true
        })
      );
      const restoreFetch = installFetchRouter(tursoHandler);
      try {
        saveUserAvatar('developments', {
          gender: 'masculino',
          skinTone: '#EDB98A',
          hair: 'shortFlat',
          hairColor: '#2C1B18',
          outfit: 'blazerAndShirt',
          outfitColor: '#1E6B5B',
          bgTone: '#E8EDFF',
          facialHair: 'none',
          eyewear: 'round',
          glassesColor: '#2563EB',
          extra: 'none'
        });
        await new Promise(r => setTimeout(r, 60));

        const prefRow = mockTurso.userPreferences.get('developments@capricorniocoffees.com.br');
        expect(JSON.parse(prefRow.favorites)).toEqual(['despesas_viagem', 'boletim_producao']);
        expect(JSON.parse(prefRow.avatar_config).glassesColor).toBe('#2563EB');

        localStorage.removeItem('caprinexus_avatar_v1:developments');
        const restored = await fetchUserAvatarFromTurso('developments');
        expect(restored?.glassesColor).toBe('#2563EB');
      } finally {
        restoreFetch();
      }
    });

    it('Endpoints irmãos (/api/rdv e /api/turso) respondem sem conflito de rotas ou tabelas', async () => {
      const adminHeader = {
        'x-capri-user': encodeUserHeader({
          id: 'master-dev-id',
          username: 'developments',
          email: 'developments@capricorniocoffees.com.br'
        })
      };

      const rdvRes = createMockRes();
      await rdvHandler({ method: 'GET', headers: adminHeader, query: { type: 'stats' } } as any, rdvRes);
      expect(rdvRes.statusCode).toBe(200);
      expect(rdvRes.body?.tursoOnline).toBe(true);

      const tursoRes = createMockRes();
      await tursoHandler(
        { method: 'POST', headers: adminHeader, body: { action: 'fetch_collection', collection: 'ordens_servico' } } as any,
        tursoRes
      );
      expect(tursoRes.statusCode).toBe(200);
      expect(Array.isArray(tursoRes.body?.rows)).toBe(true);
    });

    it('Leitura íntegra dos módulos operacionais (Boletim, Almoxarifado, O.S., NC/AC2, Rebenefício e Log do Sistema)', async () => {
      const adminHeader = {
        'x-capri-user': encodeUserHeader({
          id: 'master-dev-id',
          username: 'developments',
          email: 'developments@capricorniocoffees.com.br'
        })
      };

      const collections = [
        'boletim_producao',
        'almoxarifado_itens',
        'ordens_servico',
        'nc_ac2_records',
        'rebeneficio_guias'
      ];

      for (const col of collections) {
        const res = createMockRes();
        await tursoHandler(
          { method: 'POST', headers: adminHeader, body: { action: 'fetch_collection', collection: col } } as any,
          res
        );
        expect(res.statusCode).toBe(200);
        expect(res.body?.rows?.length).toBeGreaterThan(0);
      }

      expect(normalizeEntryDateToISO('05/11/2026')).toBe('2026-11-05');

      localStorage.setItem(
        'talos_auth_user_v2',
        JSON.stringify({
          id: 'master-dev-id',
          username: 'developments',
          email: 'developments@capricorniocoffees.com.br',
          role: 'admin',
          isMaster: true
        })
      );
      const restoreFetch = installFetchRouter(tursoHandler);
      try {
        const logs = await fetchSystemAuditLogsFromTurso(50);
        expect(logs.map(l => l.id)).toContain('sys-1');
        expect(logs.map(l => l.id)).toContain('leg-1');
      } finally {
        restoreFetch();
      }
    });
  });
});

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@libsql/client', () => ({
  createClient: () => (globalThis as any).__CAPRI_MOCK_TURSO__
}));

vi.mock('@libsql/client/web', () => ({
  createClient: () => (globalThis as any).__CAPRI_MOCK_TURSO__
}));

vi.mock('../api/_lib/tursoClient', () => ({
  getServerTursoConfig: () => ({
    url: 'libsql://mock-caprinexus.turso.io',
    authToken: 'mock-token'
  }),
  getSharedTursoClient: () => (globalThis as any).__CAPRI_MOCK_TURSO__
}));

vi.mock('../api/_lib/tursoClient.js', () => ({
  getServerTursoConfig: () => ({
    url: 'libsql://mock-caprinexus.turso.io',
    authToken: 'mock-token'
  }),
  getSharedTursoClient: () => (globalThis as any).__CAPRI_MOCK_TURSO__
}));

import tursoHandler from '../api/turso';
import usersHandler from '../api/users';
import { signSessionToken } from '../api/_lib/authMiddleware';

process.env.CAPRI_SESSION_SECRET = process.env.CAPRI_SESSION_SECRET || 'caprinexus_test_session_secret_2026';
import { effectiveAccess, hasPermission } from '../src/rbac';
import { StorageService, ActiveUser } from '../src/components/despesasViagem/services/storage';
import { normalizeEntryDateToISO } from '../src/services/tursoService';
import { fetchSystemAuditLogsFromTurso } from '../src/services/systemLogService';
import { saveUserAvatar, loadUserAvatar, fetchUserAvatarFromTurso } from '../src/services/avatarStorage';
import { AppUser } from '../src/types';

// Mock de localStorage resiliente para ambiente Vitest (Node)
const memoryStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => (key in memoryStorage ? memoryStorage[key] : null),
    setItem: (key: string, val: string) => {
      memoryStorage[key] = String(val);
    },
    removeItem: (key: string) => {
      delete memoryStorage[key];
    },
    clear: () => {
      for (const k of Object.keys(memoryStorage)) {
        delete memoryStorage[k];
      }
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

/**
 * Banco em memória fiel às tabelas do Turso usadas pelas APIs e serviços testados.
 */
function createStatefulMockTurso() {
  const users = new Map<string, any>();
  const capriUsers = new Map<string, any>();
  const collectionDocs = new Map<string, any>(); // key: `${collection}::${docId}`
  const ncRecords = new Map<string, any>();
  const userPreferences = new Map<string, any>();
  const systemAuditLogs = new Map<string, any>();
  const legacyAuditLogs = new Map<string, any>();

  // Seed Admin Master (developments) e usuários de teste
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
      specialCapabilities: u.specialCapabilities || []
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
      updated_at: '2026-12-09T10:00:00.000Z'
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
      raw_data: raw,
      updated_at: '2026-12-09T10:00:00.000Z'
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
    permissions: { despesas_viagem: ['view'] },
    allowedModules: ['despesas_viagem'],
    specialCapabilities: ['despesas_viagem_viajante']
  });

  seedUser({
    id: 'user-logistica-1',
    username: 'logistica.teste',
    email: 'logistica.teste@capricorniocoffees.com.br',
    name: 'Operador Logística',
    role: 'operador',
    permissions: { patio_checklist_logistica: ['view'] },
    allowedModules: ['patio_checklist_logistica']
  });

  seedUser({
    id: 'user-comum-1',
    username: 'comum.teste',
    email: 'comum.teste@capricorniocoffees.com.br',
    name: 'Operador Comum',
    role: 'operador',
    permissions: { welcome: ['view'] },
    allowedModules: ['welcome']
  });

  // Seed preferências existentes (favoritos preservados no upsert de avatar)
  userPreferences.set('developments@capricorniocoffees.com.br', {
    user_email: 'developments@capricorniocoffees.com.br',
    favorites: JSON.stringify(['despesas_viagem', 'ordens_servico']),
    avatar_config: null,
    updated_at: '2026-12-09T10:00:00.000Z'
  });

  // Seed logs históricos + novos
  legacyAuditLogs.set('legacy-log-1', {
    id: 'legacy-log-1',
    user_email: 'developments@capricorniocoffees.com.br',
    user_role: 'admin',
    action: 'LOGIN',
    created_at: '2026-12-01T08:00:00.000Z',
    raw_data: JSON.stringify({ id: 'legacy-log-1', action: 'LOGIN', createdAt: '2026-12-01T08:00:00.000Z' })
  });
  systemAuditLogs.set('sys-log-1', {
    id: 'sys-log-1',
    timestamp: '2026-12-09T12:00:00.000Z',
    user_id: 'master-dev-id',
    username: 'developments',
    user_name: 'CapriNexus Admin',
    category: 'AUTH',
    level: 'INFO',
    action: 'LOGIN',
    details: 'Acesso validado',
    metadata_json: '{}'
  });

  const execute = async (input: string | { sql: string; args?: any[] }) => {
    const sql = (typeof input === 'string' ? input : input.sql).trim();
    const args = typeof input === 'string' ? [] : input.args || [];
    const upper = sql.toUpperCase();

    if (upper.startsWith('CREATE TABLE') || upper.startsWith('ALTER TABLE')) {
      return { rows: [] };
    }

    // Lookups em users
    if (upper.includes('FROM USERS')) {
      if (upper.includes('WHERE')) {
        const list = Array.from(users.values()).filter(r =>
          args.some(a => a && [r.id, r.username, r.email].map(v => String(v || '').toLowerCase()).includes(String(a).toLowerCase()))
        );
        return { rows: list };
      }
      return { rows: Array.from(users.values()) };
    }

    // Lookups em capri_users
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
      const targetId = String(args[args.length - 1] || '');
      const row = users.get(targetId);
      if (row) {
        row.role = args[0] ?? row.role;
        row.permissions_json = args[5] ?? row.permissions_json;
        row.special_capabilities = args[6] ?? row.special_capabilities;
        row.raw_data = args[7] ?? row.raw_data;
      }
      return { rows: [], rowsAffected: 1 };
    }

    if (upper.startsWith('INSERT INTO CAPRI_USERS')) {
      const id = String(args[0]);
      capriUsers.set(id, {
        id,
        username: args[1],
        email: args[2],
        name: args[3],
        display_name: args[4],
        role: args[5],
        status: args[6],
        permissions: args[7],
        allowed_modules: args[8],
        special_capabilities: args[9],
        rdv_access: args[10],
        raw_data: args[11],
        updated_at: args[13]
      });
      return { rows: [], rowsAffected: 1 };
    }

    // user_preferences
    if (upper.includes('INSERT INTO USER_PREFERENCES')) {
      const email = String(args[0] || '').toLowerCase();
      const existing = userPreferences.get(email) || { user_email: email, favorites: null };
      userPreferences.set(email, {
        ...existing,
        avatar_config: args[1],
        updated_at: args[2]
      });
      return { rows: [] };
    }

    if (upper.includes('FROM USER_PREFERENCES')) {
      const rows = args
        .map(a => userPreferences.get(String(a || '').toLowerCase()))
        .filter(Boolean);
      return { rows };
    }

    // capri_collection_docs
    if (upper.includes('INSERT INTO CAPRI_COLLECTION_DOCS')) {
      const [collectionName, docId, area, status, createdAt, updatedAt, rawData] = args;
      collectionDocs.set(`${collectionName}::${docId}`, {
        collection_name: collectionName,
        doc_id: docId,
        area,
        status,
        created_at: createdAt,
        updated_at: updatedAt,
        raw_data: rawData
      });
      return { rows: [] };
    }

    if (upper.startsWith('DELETE FROM CAPRI_COLLECTION_DOCS')) {
      const [collectionName, docId] = args;
      collectionDocs.delete(`${collectionName}::${docId}`);
      return { rows: [] };
    }

    if (upper.includes('FROM CAPRI_COLLECTION_DOCS')) {
      const collectionName = String(args[0] || '');
      const rows = Array.from(collectionDocs.values()).filter(r => r.collection_name === collectionName);
      if (upper.includes('DOC_ID = ?')) {
        const docId = String(args[1] || '');
        return { rows: rows.filter(r => r.doc_id === docId) };
      }
      return { rows };
    }

    // nc_ac2_records
    if (upper.includes('INSERT INTO NC_AC2_RECORDS')) {
      const [id, numRegistro, tipo, departamento, workflowStage, status, dataAbertura, updatedAt, rawData] = args;
      ncRecords.set(String(id), {
        id,
        num_registro: numRegistro,
        tipo,
        departamento,
        workflow_stage: workflowStage,
        status,
        data_abertura: dataAbertura,
        updated_at: updatedAt,
        raw_data: rawData
      });
      return { rows: [] };
    }

    if (upper.includes('FROM NC_AC2_RECORDS')) {
      return { rows: Array.from(ncRecords.values()) };
    }

    if (upper.startsWith('DELETE FROM NC_AC2_RECORDS')) {
      ncRecords.delete(String(args[0] || ''));
      return { rows: [] };
    }

    // patio_checklists
    if (upper.includes('FROM PATIO_CHECKLISTS')) {
      return {
        rows: [
          { id: 'chk-log-1', acesso: 'logistica', status: 'OK', created_at: '2026-12-09T10:00:00Z' },
          { id: 'chk-bal-1', acesso: 'balanca', status: 'OK', created_at: '2026-12-09T10:00:00Z' }
        ]
      };
    }

    // system_audit_logs & audit_logs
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
    userPreferences,
    collectionDocs,
    ncRecords
  };
}

let activeMockTurso: ReturnType<typeof createStatefulMockTurso> = createStatefulMockTurso();
(globalThis as any).__CAPRI_MOCK_TURSO__ = {
  execute: (input: any) => activeMockTurso.client.execute(input),
  batch: (stmts: any[]) => activeMockTurso.client.batch(stmts)
};

describe('Bateria Completa de Regressão Pós-Migração — CapriNexus', () => {
  let mockTurso: ReturnType<typeof createStatefulMockTurso>;

  beforeEach(() => {
    localStorage.clear();
    mockTurso = createStatefulMockTurso();
    activeMockTurso = mockTurso;
    process.env.TURSO_DATABASE_URL = 'libsql://mock-caprinexus.turso.io';
    process.env.TURSO_AUTH_TOKEN = 'mock-token';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =========================================================================
  // 1. AUTENTICAÇÃO, RBAC, GOVERNANÇA DE USUÁRIOS E AVATAR
  // =========================================================================
  describe('1. Autenticação, RBAC, Usuários e Avatar', () => {
    it('Admin Master (@developments) salva acessos via PUT /api/users com 200 OK com token assinado (e rejeita 401 sem token)', async () => {
      const noTokenRes = createMockRes();
      await usersHandler(
        {
          method: 'PUT',
          headers: {
            'x-capri-user': encodeUserHeader({
              id: 'master-dev-id',
              username: 'developments',
              email: 'developments@capricorniocoffees.com.br',
              role: 'admin',
              isMaster: true
            })
          },
          body: { id: 'user-logistica-1', allowedModules: ['patio_checklist_logistica'] }
        } as any,
        noTokenRes
      );
      expect(noTokenRes.statusCode).toBe(401);

      const req: any = {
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
          id: 'user-logistica-1',
          username: 'logistica.teste',
          permissions: {
            patio_checklist_logistica: ['view'],
            patio_checklist_balanca: ['view']
          },
          allowedModules: ['patio_checklist_logistica', 'patio_checklist_balanca']
        }
      };
      const res = createMockRes();
      await usersHandler(req, res);
      if (res.statusCode !== 200) {
        throw new Error(`Unexpected ${res.statusCode}: ${JSON.stringify(res.body)}`);
      }
      expect(res.statusCode).toBe(200);
      expect(res.body?.success).toBe(true);
    });

    it('Usuário comum (role !== admin) é bloqueado com 403 Forbidden ao tentar editar terceiros ou se autopromover', async () => {
      const req: any = {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${signSessionToken({
            id: 'user-comum-1',
            username: 'comum.teste',
            email: 'comum.teste@capricorniocoffees.com.br',
            role: 'operador'
          })}`,
          'x-capri-user': encodeUserHeader({
            id: 'user-comum-1',
            username: 'comum.teste',
            email: 'comum.teste@capricorniocoffees.com.br',
            role: 'operador'
          })
        },
        body: {
          id: 'user-comum-1',
          role: 'admin'
        }
      };
      const res = createMockRes();
      await usersHandler(req, res);
      expect(res.statusCode).toBe(403);
    });

    it('Preserva favorites em user_preferences ao salvar e buscar avatar_config durante login/logout', async () => {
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

      // Mock fetch roteando /api/turso para o tursoHandler com client em memória
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        const body = init?.body ? JSON.parse(init.body) : {};
        const req: any = {
          method: init?.method || 'POST',
          headers: init?.headers || {},
          body
        };
        const res = createMockRes();
        await tursoHandler(req, res);
        return {
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          json: async () => res.body
        } as any;
      }) as any;

      try {
        saveUserAvatar('developments', {
          gender: 'masculino',
          skinTone: 'light',
          hair: 'shortFlat',
          hairColor: 'darkBrown',
          outfit: 'blazerAndShirt',
          outfitColor: 'verde',
          bgTone: 'slate',
          facialHair: 'none',
          accessory: 'none'
        });

        await new Promise(r => setTimeout(r, 80));

        // Verifica que favorites originais continuam intactos no Turso
        const prefRow = mockTurso.userPreferences.get('developments@capricorniocoffees.com.br');
        expect(JSON.parse(prefRow.favorites)).toEqual(['despesas_viagem', 'ordens_servico']);
        expect(JSON.parse(prefRow.avatar_config).outfitColor).toBe('verde');

        // Simula novo navegador (localStorage limpo) e login novamente
        localStorage.removeItem('caprinexus_avatar_v1:developments');
        expect(loadUserAvatar('developments')).toBeNull();

        const restored = await fetchUserAvatarFromTurso('developments');
        expect(restored?.outfit).toBe('blazerAndShirt');
        expect(loadUserAvatar('developments')?.outfitColor).toBe('verde');
      } finally {
        globalThis.fetch = origFetch;
      }
    });
  });

  // =========================================================================
  // 2. DESPESAS DE VIAGEM — PERMISSÃO ADITIVA, BLOQUEIO 403 E VIAGEM SINTÉTICA
  // =========================================================================
  describe('2. Despesas de Viagem (CapriGo)', () => {
    it('Permissão combinada (Viajante + Financeiro) libera abas do viajante E Mesa de Conferência (approvals)', () => {
      const combinedUser: ActiveUser = {
        id: 'user-comb-1',
        name: 'Gestor Viajante Financeiro',
        email: 'comb@capricorniocoffees.com.br',
        role: 'Viajante',
        department: 'Financeiro',
        rdvAccess: { viajante: true, financeiro: true }
      };

      const tabs = StorageService.getAllowedTabsForUser(combinedUser);
      expect(tabs).toContain('dashboard');
      expect(tabs).toContain('rdvs');
      expect(tabs).toContain('expenses');
      expect(tabs).toContain('approvals');
      expect(StorageService.canAccessTab('approvals', combinedUser)).toBe(true);
    });

    it('Viajante sem permissão financeira recebe 403 ao tentar aprovar/glosar RDV no back-end', async () => {
      const req: any = {
        method: 'POST',
        headers: {
          'x-capri-user': encodeUserHeader({
            id: 'user-viajante-1',
            username: 'viajante.teste',
            email: 'viajante.teste@capricorniocoffees.com.br',
            role: 'operador'
          })
        },
        body: {
          action: 'upsert_collection_doc',
          collection: 'despesas_viagem_rdvs',
          docId: 'test_rdv_glosa',
          payload: { id: 'test_rdv_glosa', status: 'Aprovado', is_test: true }
        }
      };
      const res = createMockRes();
      await tursoHandler(req, res);
      expect(res.statusCode).toBe(403);
    });

    it('Ciclo completo criar -> listar -> excluir viagem sintética (is_test: true) sem sujeira residual', async () => {
      const headers = {
        'x-capri-user': encodeUserHeader({
          id: 'user-viajante-1',
          username: 'viajante.teste',
          email: 'viajante.teste@capricorniocoffees.com.br',
          role: 'operador'
        })
      };

      // Criar
      const createRes = createMockRes();
      await tursoHandler(
        {
          method: 'POST',
          headers,
          body: {
            action: 'upsert_collection_doc',
            collection: 'despesas_viagem_rdvs',
            docId: 'test_trip_is_test_1',
            payload: {
              id: 'test_trip_is_test_1',
              title: 'Viagem Teste QA',
              destination: 'São Paulo',
              status: 'Rascunho',
              is_test: true
            }
          }
        } as any,
        createRes
      );
      expect(createRes.statusCode).toBe(200);

      // Listar
      const listRes = createMockRes();
      await tursoHandler(
        {
          method: 'POST',
          headers,
          body: { action: 'fetch_collection', collection: 'despesas_viagem_rdvs' }
        } as any,
        listRes
      );
      expect(listRes.statusCode).toBe(200);
      expect(listRes.body?.rows?.some((r: any) => r.id === 'test_trip_is_test_1' && r.is_test === true)).toBe(true);

      // Excluir (limpeza obrigatória)
      const delRes = createMockRes();
      await tursoHandler(
        {
          method: 'POST',
          headers,
          body: {
            action: 'delete_collection_doc',
            collection: 'despesas_viagem_rdvs',
            docId: 'test_trip_is_test_1'
          }
        } as any,
        delRes
      );
      expect(delRes.statusCode).toBe(200);
      expect(mockTurso.collectionDocs.has('despesas_viagem_rdvs::test_trip_is_test_1')).toBe(false);
    });
  });

  // =========================================================================
  // 3. CHECKLISTS SETORIAIS (LOGÍSTICA, BALANÇA, QUALIDADE, ARMAZÉM, PORTARIA)
  // =========================================================================
  describe('3. Checklists por Setor', () => {
    it('Colaborador com patio_checklist_logistica acessa apenas checklist da logística (e sem chave é bloqueado com 403)', async () => {
      const logisticaUser: AppUser = {
        id: 'user-logistica-1',
        username: 'logistica.teste',
        email: 'logistica.teste@capricorniocoffees.com.br',
        name: 'Operador Logística',
        role: 'operador' as any,
        status: 'Ativo',
        permissions: { patio_checklist_logistica: ['view'] },
        allowedModules: ['patio_checklist_logistica']
      };

      expect(hasPermission(logisticaUser, 'patio_checklist_logistica')).toBe(true);
      expect(hasPermission(logisticaUser, 'patio_checklist_balanca')).toBe(false);
      expect(effectiveAccess(logisticaUser).allowedModules).toContain('patio_checklist_logistica');

      // Consulta ao backend para patio_checklists com usuário autorizado
      const okRes = createMockRes();
      await tursoHandler(
        {
          method: 'POST',
          headers: {
            'x-capri-user': encodeUserHeader({
              id: 'user-logistica-1',
              username: 'logistica.teste',
              email: 'logistica.teste@capricorniocoffees.com.br',
              role: 'operador'
            })
          },
          body: { action: 'execute', sql: 'SELECT * FROM patio_checklists', args: [] }
        } as any,
        okRes
      );
      expect(okRes.statusCode).toBe(200);
      expect(okRes.body?.rows?.every((r: any) => r.acesso === 'logistica')).toBe(true);

      // Usuário comum sem nenhum checklist recebe 403
      const deniedRes = createMockRes();
      await tursoHandler(
        {
          method: 'POST',
          headers: {
            'x-capri-user': encodeUserHeader({
              id: 'user-comum-1',
              username: 'comum.teste',
              email: 'comum.teste@capricorniocoffees.com.br',
              role: 'operador'
            })
          },
          body: { action: 'execute', sql: 'SELECT * FROM patio_checklists', args: [] }
        } as any,
        deniedRes
      );
      expect(deniedRes.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // 4. BOLETIM DIÁRIO, LOG DO SISTEMA, ALMOXARIFADO, O.S. E NC/AC2 (100% TURSO)
  // =========================================================================
  describe('4. Boletim Diário, Logs, Almoxarifado, O.S. e NC/AC2', () => {
    it('Normaliza todos os formatos de data do Boletim Diário para YYYY-MM-DD', () => {
      expect(normalizeEntryDateToISO('05/11/2026')).toBe('2026-11-05');
      expect(normalizeEntryDateToISO('05/11/2026 08:30')).toBe('2026-11-05');
      expect(normalizeEntryDateToISO('2026-11-05T03:00:00.000Z')).toBe('2026-11-05');
      expect(normalizeEntryDateToISO('05-11-2026')).toBe('2026-11-05');
      expect(normalizeEntryDateToISO(46331)).toBe('2026-11-05');
    });

    it('Log do Sistema unifica system_audit_logs + audit_logs históricos ordenados do mais recente para o mais antigo', async () => {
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

      const origFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        const body = init?.body ? JSON.parse(init.body) : {};
        const req: any = {
          method: init?.method || 'POST',
          headers: init?.headers || {},
          body
        };
        const res = createMockRes();
        await tursoHandler(req, res);
        return {
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          json: async () => res.body
        } as any;
      }) as any;

      try {
        const logs = await fetchSystemAuditLogsFromTurso(100);
        const ids = logs.map(l => l.id);
        expect(ids).toContain('sys-log-1');
        expect(ids).toContain('legacy-log-1');
        expect(ids.indexOf('sys-log-1')).toBeLessThan(ids.indexOf('legacy-log-1'));
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    it('Ciclo completo CRUD (criar -> listar -> atualizar -> excluir) com is_test: true em Almoxarifado, O.S. e NC/AC2', async () => {
      const adminHeaders = {
        'x-capri-user': encodeUserHeader({
          id: 'master-dev-id',
          username: 'developments',
          email: 'developments@capricorniocoffees.com.br',
          role: 'admin',
          isMaster: true
        })
      };

      const targets = [
        {
          collection: 'almoxarifado_itens',
          docId: 'test_almox_item_1',
          createPayload: { id: 'test_almox_item_1', nome: 'Rolamento QA', estoqueAtual: 5, is_test: true },
          updatePayload: { id: 'test_almox_item_1', nome: 'Rolamento QA', estoqueAtual: 8, is_test: true },
          verifyField: 'estoqueAtual',
          expectedUpdated: 8
        },
        {
          collection: 'ordens_servico',
          docId: 'test_os_1',
          createPayload: { id: 'test_os_1', numero: 99999, status: 'Aberta', titulo: 'OS Teste QA', is_test: true },
          updatePayload: { id: 'test_os_1', numero: 99999, status: 'Concluída', titulo: 'OS Teste QA', is_test: true },
          verifyField: 'status',
          expectedUpdated: 'Concluída'
        },
        {
          collection: 'nc_ac2_records',
          docId: 'test_nc_1',
          createPayload: { id: 'test_nc_1', numRegistro: 'NC-TEST-999', tipo: 'NC', status: 'ABERTA', is_test: true },
          updatePayload: { id: 'test_nc_1', numRegistro: 'NC-TEST-999', tipo: 'NC', status: 'ENCERRADA', is_test: true },
          verifyField: 'status',
          expectedUpdated: 'ENCERRADA'
        }
      ];

      for (const t of targets) {
        // 1. Criar
        const createRes = createMockRes();
        await tursoHandler(
          {
            method: 'POST',
            headers: adminHeaders,
            body: { action: 'upsert_collection_doc', collection: t.collection, docId: t.docId, payload: t.createPayload }
          } as any,
          createRes
        );
        expect(createRes.statusCode).toBe(200);

        // 2. Atualizar
        const updRes = createMockRes();
        await tursoHandler(
          {
            method: 'POST',
            headers: adminHeaders,
            body: { action: 'upsert_collection_doc', collection: t.collection, docId: t.docId, payload: t.updatePayload }
          } as any,
          updRes
        );
        expect(updRes.statusCode).toBe(200);

        // 3. Listar e confirmar atualização
        const listRes = createMockRes();
        await tursoHandler(
          {
            method: 'POST',
            headers: adminHeaders,
            body: { action: 'fetch_collection', collection: t.collection }
          } as any,
          listRes
        );
        expect(listRes.statusCode).toBe(200);
        const found = listRes.body?.rows?.find((r: any) => r.id === t.docId);
        expect(found).toBeDefined();
        expect(found[t.verifyField]).toBe(t.expectedUpdated);

        // 4. Excluir registro sintético (limpeza obrigatória)
        const delRes = createMockRes();
        await tursoHandler(
          {
            method: 'POST',
            headers: adminHeaders,
            body: { action: 'delete_collection_doc', collection: t.collection, docId: t.docId }
          } as any,
          delRes
        );
        expect(delRes.statusCode).toBe(200);
        expect(mockTurso.collectionDocs.has(`${t.collection}::${t.docId}`)).toBe(false);
      }

      // Garante que nenhuma sobra is_test permaneceu em collectionDocs ou ncRecords
      const leftoverCollectionTests = Array.from(mockTurso.collectionDocs.values()).filter(r =>
        String(r.raw_data || '').includes('"is_test":true')
      );
      expect(leftoverCollectionTests.length).toBe(0);
    });
  });
});

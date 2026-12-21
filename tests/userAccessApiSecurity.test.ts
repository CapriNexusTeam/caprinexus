import test from 'node:test';
import assert from 'node:assert/strict';
import { createUserAccessHandler, TursoQueryExecutor } from '../api/user-access';
import { signSessionToken } from '../api/_lib/authMiddleware';

process.env.CAPRI_SESSION_SECRET = process.env.CAPRI_SESSION_SECRET || 'caprinexus_test_session_secret_2026';
import {
  effectiveAccess,
  extractLegacyUnmappedModules,
  getOperationalModules,
  mergeUsersWithTurso
} from '../src/services/userAccessService';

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

interface TursoUserRow {
  id: string;
  username: string;
  email: string;
  name: string;
  display_name: string;
  role: string;
  status: string;
  password_plain: string | null;
  force_password_change: number;
  use_custom_permissions: number;
  allowed_modules: string;
  special_capabilities: string;
  permissions: string;
  rdv_access: string;
  raw_data: string;
  created_at: string;
  updated_at: string;
}

function createInMemoryTursoEnv(options?: { failWrite?: boolean }) {
  const rows = new Map<string, TursoUserRow>();

  const seed = (row: Partial<TursoUserRow> & { id: string; username: string }) => {
    const now = '2026-11-30T10:00:00.000Z';
    const fullRow: TursoUserRow = {
      id: row.id,
      username: row.username,
      email: row.email || `${row.username}@caprinexus.local`,
      name: row.name || row.username,
      display_name: row.display_name || row.name || row.username,
      role: row.role || 'requester',
      status: row.status || 'Ativo',
      password_plain: row.password_plain ?? null,
      force_password_change: row.force_password_change ?? 0,
      use_custom_permissions: row.use_custom_permissions ?? 1,
      allowed_modules: row.allowed_modules || '[]',
      special_capabilities: row.special_capabilities || '[]',
      permissions: row.permissions || '{}',
      rdv_access: row.rdv_access || '{}',
      raw_data:
        row.raw_data ||
        JSON.stringify({
          id: row.id,
          username: row.username,
          email: row.email || `${row.username}@caprinexus.local`,
          role: row.role || 'requester',
          cargo: 'Colaborador',
          status: row.status || 'Ativo'
        }),
      created_at: row.created_at || now,
      updated_at: row.updated_at || now
    };
    rows.set(fullRow.id, fullRow);
  };

  seed({
    id: 'admin_uid_1',
    username: 'admin.master',
    email: 'admin.master@capricorniocoffees.com.br',
    name: 'Admin Master',
    role: 'admin',
    raw_data: JSON.stringify({
      id: 'admin_uid_1',
      username: 'admin.master',
      email: 'admin.master@capricorniocoffees.com.br',
      role: 'admin',
      cargo: 'ADM MASTER',
      status: 'Ativo'
    })
  });

  seed({
    id: 'user_a',
    username: 'apimenta01',
    email: 'apimenta01@caprinexus.local',
    name: 'Aline Pimenta',
    role: 'requester',
    password_plain: 'senha_preservada_nao_tocar',
    allowed_modules: JSON.stringify(['patio_logistica']),
    special_capabilities: JSON.stringify(['patio_balanca']),
    permissions: JSON.stringify({ patio_logistica: ['view'] }),
    rdv_access: JSON.stringify({ viajante: true, financeiro: false }),
    raw_data: JSON.stringify({
      id: 'user_a',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester',
      cargo: 'Operador de Balança',
      departamento: 'Logística',
      status: 'Ativo'
    })
  });

  seed({
    id: 'user_b',
    username: 'colaborador.b',
    email: 'b@caprinexus.local',
    name: 'Colaborador B',
    role: 'requester',
    allowed_modules: JSON.stringify(['nc_ac2']),
    permissions: JSON.stringify({ nc_ac2: ['view'] })
  });

  seed({
    id: 'master_developments_admin',
    username: 'developments',
    email: 'developments@capricorniocoffees.com.br',
    name: 'Developments Master',
    role: 'admin',
    password_plain: 'senha_master_intocavel',
    raw_data: JSON.stringify({
      id: 'master_developments_admin',
      username: 'developments',
      email: 'developments@capricorniocoffees.com.br',
      role: 'admin',
      isMaster: true,
      cargo: 'ADM MASTER'
    })
  });

  const executor: TursoQueryExecutor = {
    async execute({ sql, args = [] }) {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      if (normalized.startsWith('CREATE TABLE IF NOT EXISTS capri_users')) {
        return { rows: [], rowsAffected: 0 };
      }

      if (normalized === 'SELECT * FROM capri_users') {
        return { rows: Array.from(rows.values()) };
      }

      if (normalized.startsWith("SELECT * FROM capri_users WHERE (? != '' AND id = ?)")) {
        const id = String(args[0] || '');
        const uname = String(args[2] || '').toLowerCase();
        const email = String(args[4] || '').toLowerCase();
        for (const r of rows.values()) {
          if (
            (id && r.id === id) ||
            (uname && r.username.trim().toLowerCase().replace(/^@+/, '') === uname) ||
            (email && r.email.trim().toLowerCase() === email)
          ) {
            return { rows: [r] };
          }
        }
        return { rows: [] };
      }

      if (normalized.startsWith('SELECT * FROM capri_users ORDER BY name ASC, username ASC')) {
        return { rows: Array.from(rows.values()) };
      }

      if (normalized.startsWith("SELECT * FROM capri_users WHERE (? != '' AND LOWER(TRIM(REPLACE(username, '@', ''))) = ?)")) {
        const uname = String(args[0] || '').toLowerCase();
        const email = String(args[2] || '').toLowerCase();
        for (const r of rows.values()) {
          if (
            (uname && r.username.trim().toLowerCase().replace(/^@+/, '') === uname) ||
            (email && r.email.trim().toLowerCase() === email)
          ) {
            return { rows: [r] };
          }
        }
        return { rows: [] };
      }

      if (normalized.startsWith('SELECT * FROM capri_users WHERE id = ? LIMIT 1')) {
        const id = String(args[0] || '');
        const found = rows.get(id);
        return { rows: found ? [found] : [] };
      }

      if (
        normalized.startsWith(
          'SELECT * FROM capri_users WHERE id = ? OR (? != \'\' AND LOWER(REPLACE(TRIM(username), \'@\', \'\')) = ?) LIMIT 1'
        )
      ) {
        const targetId = String(args[0] || '');
        const hintUsername = String(args[2] || '').toLowerCase();
        const byId = rows.get(targetId);
        if (byId) return { rows: [byId] };
        if (hintUsername) {
          for (const r of rows.values()) {
            if (r.username.trim().toLowerCase().replace(/^@+/, '') === hintUsername) {
              return { rows: [r] };
            }
          }
        }
        return { rows: [] };
      }

      if (normalized.includes('SELECT id, role, status, raw_data FROM capri_users')) {
        const uid = String(args[0] || '');
        const email = String(args[1] || '').toLowerCase();
        const username = String(args[2] || '').toLowerCase();
        for (const r of rows.values()) {
          if (
            (uid && r.id === uid) ||
            (email && r.email.toLowerCase() === email) ||
            (username && r.username.toLowerCase() === username)
          ) {
            return { rows: [{ id: r.id, role: r.role, status: r.status, raw_data: r.raw_data }] };
          }
        }
        return { rows: [] };
      }

      if (normalized.startsWith('DELETE FROM capri_users')) {
        if (options?.failWrite) {
          throw new Error('SQLITE_BUSY: database is locked');
        }
        const id = String(args[0] || '');
        const uname = String(args[2] || '').toLowerCase();
        let deleted = 0;
        for (const [k, r] of Array.from(rows.entries())) {
          if (k === id || (uname && r.username.trim().toLowerCase().replace(/^@+/, '') === uname)) {
            rows.delete(k);
            deleted++;
          }
        }
        return { rows: [], rowsAffected: deleted };
      }

      if (normalized.startsWith('INSERT INTO capri_users')) {
        if (options?.failWrite) {
          throw new Error('SQLITE_BUSY: database is locked');
        }

        const isReset = normalized.includes('password_plain = excluded.password_plain');
        if (isReset) {
          const [
            id,
            username,
            email,
            name,
            display_name,
            role,
            status,
            password_plain,
            use_custom_permissions,
            allowed_modules,
            special_capabilities,
            permissions,
            rdv_access,
            raw_data,
            created_at,
            updated_at
          ] = args;

          const existing = rows.get(String(id));
          if (existing) {
            rows.set(String(id), {
              ...existing,
              password_plain: String(password_plain),
              force_password_change: 1,
              raw_data: String(raw_data),
              updated_at: String(updated_at)
            });
          } else {
            rows.set(String(id), {
              id: String(id),
              username: String(username),
              email: String(email),
              name: String(name),
              display_name: String(display_name),
              role: String(role),
              status: String(status),
              password_plain: String(password_plain),
              force_password_change: 1,
              use_custom_permissions: Number(use_custom_permissions),
              allowed_modules: String(allowed_modules),
              special_capabilities: String(special_capabilities),
              permissions: String(permissions),
              rdv_access: String(rdv_access),
              raw_data: String(raw_data),
              created_at: String(created_at),
              updated_at: String(updated_at)
            });
          }
          return { rows: [], rowsAffected: 1 };
        }

        const [
          id,
          username,
          email,
          name,
          display_name,
          role,
          status,
          password_plain,
          force_password_change,
          allowed_modules,
          special_capabilities,
          permissions,
          rdv_access,
          raw_data,
          created_at,
          updated_at
        ] = args;

        const existing = rows.get(String(id));
        if (existing) {
          rows.set(String(id), {
            ...existing,
            status: normalized.includes('status = excluded.status') ? String(status) : existing.status,
            use_custom_permissions: 1,
            allowed_modules: String(allowed_modules),
            special_capabilities: String(special_capabilities),
            permissions: String(permissions),
            rdv_access: String(rdv_access),
            raw_data: String(raw_data),
            updated_at: String(updated_at)
          });
        } else {
          rows.set(String(id), {
            id: String(id),
            username: String(username),
            email: String(email),
            name: String(name),
            display_name: String(display_name),
            role: String(role),
            status: String(status),
            password_plain: password_plain ? String(password_plain) : null,
            force_password_change: Number(force_password_change || 0),
            use_custom_permissions: 1,
            allowed_modules: String(allowed_modules),
            special_capabilities: String(special_capabilities),
            permissions: String(permissions),
            rdv_access: String(rdv_access),
            raw_data: String(raw_data),
            created_at: String(created_at),
            updated_at: String(updated_at)
          });
        }
        return { rows: [], rowsAffected: 1 };
      }

      throw new Error(`Query não mockada: ${normalized}`);
    }
  };

  return { rows, executor };
}

function makeAdminHeader(uid = 'admin_uid_1', username = 'admin.master') {
  return JSON.stringify({ id: uid, username, role: 'admin' });
}

function makeAdminAuthHeaders(uid = 'admin_uid_1', username = 'admin.master') {
  return {
    authorization: `Bearer ${signSessionToken({
      id: uid,
      username,
      email: `${username}@capricorniocoffees.com.br`,
      role: 'admin'
    })}`,
    'x-capri-user': makeAdminHeader(uid, username)
  };
}

test('liberar e revogar módulo para admin_uid_1 via Turso atualiza apenas o alvo e preserva senha/dados cadastrais', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  const reqGrant: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      targetUserId: 'user_a',
      allowedModules: ['patio_logistica', 'rdv'],
      specialCapabilities: ['patio_balanca'],
      permissions: { patio_logistica: ['view'], rdv: ['view', 'create'] },
      rdvAccess: { viajante: true, financeiro: false }
    }
  };
  const resGrant = createMockRes();
  await handler(reqGrant, resGrant);

  assert.equal(resGrant.statusCode, 200);
  assert.equal(resGrant.body.success, true);

  const updatedA = rows.get('user_a')!;
  assert.deepEqual(JSON.parse(updatedA.allowed_modules), ['patio_logistica', 'rdv']);
  assert.equal(updatedA.password_plain, 'senha_preservada_nao_tocar');
  const rawA = JSON.parse(updatedA.raw_data);
  assert.equal(rawA.cargo, 'Operador de Balança');
  assert.equal(rawA.departamento, 'Logística');

  // Usuário B permanece intacto
  assert.deepEqual(JSON.parse(rows.get('user_b')!.allowed_modules), ['nc_ac2']);

  // Revogar módulo rdv
  const reqRevoke: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      targetUserId: 'user_a',
      allowedModules: ['patio_logistica'],
      specialCapabilities: ['patio_balanca'],
      permissions: { patio_logistica: ['view'] },
      rdvAccess: { viajante: false, financeiro: false }
    }
  };
  const resRevoke = createMockRes();
  await handler(reqRevoke, resRevoke);

  assert.equal(resRevoke.statusCode, 200);
  assert.deepEqual(JSON.parse(rows.get('user_a')!.allowed_modules), ['patio_logistica']);

  const eff = effectiveAccess({
    ...JSON.parse(rows.get('user_a')!.raw_data),
    allowedModules: JSON.parse(rows.get('user_a')!.allowed_modules),
    specialCapabilities: JSON.parse(rows.get('user_a')!.special_capabilities),
    permissions: JSON.parse(rows.get('user_a')!.permissions),
    rdvAccess: JSON.parse(rows.get('user_a')!.rdv_access),
    useCustomPermissions: true
  });
  assert.equal(eff.allowedModules.includes('rdv'), false);
});

test('atualização parcial via Turso preserva campos omitidos e UPSERT cria registro novo quando ausente', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  // Atualização parcial de user_a (somente allowedModules)
  const reqPartial: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      targetUserId: 'user_a',
      allowedModules: ['patio_logistica', 'qualidade']
    }
  };
  const resPartial = createMockRes();
  await handler(reqPartial, resPartial);

  assert.equal(resPartial.statusCode, 200);
  const afterPartial = rows.get('user_a')!;
  assert.deepEqual(JSON.parse(afterPartial.allowed_modules), ['patio_logistica', 'qualidade']);
  assert.deepEqual(JSON.parse(afterPartial.special_capabilities), ['patio_balanca']);
  assert.deepEqual(JSON.parse(afterPartial.rdv_access), { viajante: true, financeiro: false });

  // UPSERT de usuário novo ainda não presente na tabela capri_users
  const reqNewUser: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      targetUserId: 'novo_usuario_99',
      allowedModules: ['almoxarifado'],
      userSnapshot: {
        username: 'novo.usuario',
        email: 'novo.usuario@caprinexus.local',
        name: 'Novo Usuário',
        role: 'requester',
        status: 'Ativo'
      }
    }
  };
  const resNewUser = createMockRes();
  await handler(reqNewUser, resNewUser);

  assert.equal(resNewUser.statusCode, 200);
  const inserted = rows.get('novo_usuario_99');
  assert.ok(inserted);
  assert.equal(inserted!.username, 'novo.usuario');
  assert.deepEqual(JSON.parse(inserted!.allowed_modules), ['almoxarifado']);
});

test('reset_password atualiza force_password_change no Turso e bloqueia conta master com 403', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  const reqReset: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      action: 'reset_password',
      targetUserId: 'user_a',
      temporaryPassword: '000'
    }
  };
  const resReset = createMockRes();
  await handler(reqReset, resReset);

  assert.equal(resReset.statusCode, 200);
  assert.equal(rows.get('user_a')!.password_plain, '000000');
  assert.equal(rows.get('user_a')!.force_password_change, 1);

  const reqMasterReset: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      action: 'reset_password',
      targetUserId: 'master_developments_admin'
    }
  };
  const resMasterReset = createMockRes();
  await handler(reqMasterReset, resMasterReset);

  assert.equal(resMasterReset.statusCode, 403);
  assert.equal(rows.get('master_developments_admin')!.password_plain, 'senha_master_intocavel');
});

test('usuário comum recebe 403 e requisição sem sessão recebe 401', async () => {
  const { executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  const reqCommon: any = {
    method: 'POST',
    headers: {
      authorization: `Bearer ${signSessionToken({
        id: 'user_a',
        username: 'apimenta01',
        email: 'apimenta01@capricorniocoffees.com.br',
        role: 'requester'
      })}`,
      'x-capri-user': JSON.stringify({ id: 'user_a', username: 'apimenta01', role: 'requester' })
    },
    body: {
      targetUserId: 'user_b',
      allowedModules: ['rdv']
    }
  };
  const resCommon = createMockRes();
  await handler(reqCommon, resCommon);
  assert.equal(resCommon.statusCode, 403);

  const reqUnauth: any = {
    method: 'POST',
    headers: {},
    body: {
      targetUserId: 'user_b',
      allowedModules: ['rdv']
    }
  };
  const resUnauth = createMockRes();
  await handler(reqUnauth, resUnauth);
  assert.equal(resUnauth.statusCode, 401);
});

test('falha de escrita no Turso retorna HTTP 500 com campo JSON error detalhado', async () => {
  const { executor } = createInMemoryTursoEnv({ failWrite: true });
  const handler = createUserAccessHandler(() => executor);

  const reqFail: any = {
    method: 'POST',
    headers: makeAdminAuthHeaders(),
    body: {
      targetUserId: 'user_a',
      allowedModules: ['patio_logistica']
    }
  };
  const resFail = createMockRes();
  await handler(reqFail, resFail);

  assert.equal(resFail.statusCode, 500);
  assert.match(String(resFail.body?.error || ''), /SQLITE_BUSY: database is locked/);
});

test('extractLegacyUnmappedModules identifica slugs legados e effectiveAccess alinha contagem operacional', () => {
  const userWithLegacy: any = {
    id: 'user_legacy',
    username: 'apimenta01',
    role: 'requester',
    status: 'Ativo',
    useCustomPermissions: true,
    allowedModules: ['slug_antigo_inexistente', 'patio_logistica']
  };

  const legacy = extractLegacyUnmappedModules(userWithLegacy);
  assert.deepEqual(legacy, ['slug_antigo_inexistente']);

  const access = effectiveAccess(userWithLegacy);
  const operational = getOperationalModules(access.allowedModules);
  assert.deepEqual(operational, ['patio_logistica']);
});

test('GET /api/user-access retorna usuários do Turso com no-store e mergeUsersWithTurso sobrescreve Firestore legado', async () => {
  const { executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  const reqGet: any = {
    method: 'GET',
    headers: makeAdminAuthHeaders()
  };
  const resGet = createMockRes();
  await handler(reqGet, resGet);

  assert.equal(resGet.statusCode, 200);
  assert.equal(resGet.body.success, true);
  assert.match(String(resGet.headers['Cache-Control'] || ''), /no-store/);
  assert.ok(Array.isArray(resGet.body.users) && resGet.body.users.length >= 3);

  const firestoreUsers: any[] = [
    {
      id: 'user_a',
      username: 'apimenta01',
      role: 'requester',
      allowedModules: ['m1', 'm2', 'm3', 'm4']
    }
  ];
  const tursoUsers: any[] = [
    {
      id: 'user_a',
      username: 'apimenta01',
      role: 'requester',
      useCustomPermissions: true,
      allowedModules: ['patio_logistica', 'rdv', 'almoxarifado', 'ordens_servico', 'nc_ac2']
    }
  ];

  const merged = mergeUsersWithTurso(firestoreUsers, tursoUsers);
  assert.equal(merged.length, 1);
  assert.deepEqual(merged[0].allowedModules, ['patio_logistica', 'rdv', 'almoxarifado', 'ordens_servico', 'nc_ac2']);

  // Lista explícita vazia com useCustomPermissions=true não deve voltar ao padrão do cargo
  const emptyAccess = effectiveAccess({
    id: 'user_empty',
    username: 'teste.zero',
    role: 'requester',
    status: 'Ativo',
    useCustomPermissions: true,
    allowedModules: []
  } as any);
  assert.deepEqual(emptyAccess.allowedModules, []);

  assert.deepEqual(getOperationalModules(['patio_documentacao']), ['patio_documentacao']);
});

test('aprovação de usuário pendente atualiza status para Ativo no Turso e login_verify libera acesso', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  rows.set('user_testechecks', {
    id: 'user_testechecks',
    username: 'testechecks',
    email: 'testechecks@caprinexus.local',
    name: 'Teste Checks',
    display_name: 'Teste Checks',
    role: 'requester',
    status: 'AGUARDANDO_LIBERACAO',
    password_plain: '123456',
    force_password_change: 0,
    use_custom_permissions: 1,
    allowed_modules: '[]',
    special_capabilities: '[]',
    permissions: '{}',
    rdv_access: '{}',
    raw_data: JSON.stringify({
      id: 'user_testechecks',
      username: 'testechecks',
      role: 'requester',
      status: 'AGUARDANDO_LIBERACAO'
    }),
    created_at: '2026-11-30T10:00:00.000Z',
    updated_at: '2026-11-30T10:00:00.000Z'
  });

  const handler = createUserAccessHandler(() => executor);

  // 1. Antes da aprovação, login_verify deve bloquear como pendente
  const resBlocked = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: { action: 'login_verify', identifier: '  @TesteChecks ', password: '123456' }
    },
    resBlocked
  );
  assert.equal(resBlocked.statusCode, 200);
  assert.equal(resBlocked.body.success, false);
  assert.equal(resBlocked.body.code, 'INACTIVE_OR_PENDING');

  // 2. Admin aprova o usuário pendente via update_permissions com status: 'Ativo'
  const resApprove = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: makeAdminAuthHeaders(),
      body: {
        action: 'update_permissions',
        targetUserId: 'user_testechecks',
        allowedModules: ['patio_logistica'],
        userSnapshot: { username: 'testechecks', status: 'Ativo' }
      }
    },
    resApprove
  );
  assert.equal(resApprove.statusCode, 200);
  assert.equal(resApprove.body.success, true);
  assert.equal(rows.get('user_testechecks')!.status, 'Ativo');

  // 3. Após aprovação, login_verify libera acesso imediatamente
  const resAllowed = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: { action: 'login_verify', identifier: 'TesteChecks', password: '123456' }
    },
    resAllowed
  );
  assert.equal(resAllowed.statusCode, 200);
  assert.equal(resAllowed.body.success, true);
  assert.equal(resAllowed.body.user.username, 'testechecks');
  assert.equal(resAllowed.body.user.status, 'Ativo');
});

test('delete_user e método DELETE removem usuário no Turso e protegem conta master', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  const handler = createUserAccessHandler(() => executor);

  // Admin exclui user_b via POST action: delete_user
  const resDeletePost = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: makeAdminAuthHeaders(),
      body: { action: 'delete_user', targetUserId: 'user_b', username: 'colaborador.b' }
    },
    resDeletePost
  );
  assert.equal(resDeletePost.statusCode, 200);
  assert.equal(resDeletePost.body.success, true);
  assert.equal(rows.has('user_b'), false);

  // Admin exclui user_a via método DELETE
  const resDeleteHttp = createMockRes();
  await handler(
    {
      method: 'DELETE',
      headers: makeAdminAuthHeaders(),
      body: { targetUserId: 'user_a', username: 'apimenta01' }
    },
    resDeleteHttp
  );
  assert.equal(resDeleteHttp.statusCode, 200);
  assert.equal(rows.has('user_a'), false);

  // Conta master é protegida com 403
  const resDeleteMaster = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: makeAdminAuthHeaders(),
      body: { action: 'delete_user', targetUserId: 'master_developments_admin' }
    },
    resDeleteMaster
  );
  assert.equal(resDeleteMaster.statusCode, 403);
  assert.equal(rows.has('master_developments_admin'), true);
});

test('CHECKLISTS DE ACESSO: parse seguro de JSON string em allowedModules e preservação dos 5 slugs', async () => {
  const { rows, executor } = createInMemoryTursoEnv();
  const checklistSlugs = [
    'patio_checklist_portaria',
    'patio_checklist_logistica',
    'patio_checklist_qualidade',
    'patio_checklist_armazem',
    'patio_checklist_balanca'
  ];

  // Simula allowed_modules salvo como JSON duplamente serializado no Turso
  rows.set('user_checklists_str', {
    id: 'user_checklists_str',
    username: 'testechecks',
    email: 'testechecks@caprinexus.local',
    name: 'Teste Checks',
    display_name: 'Teste Checks',
    role: 'requester',
    status: 'Ativo',
    password_plain: '123456',
    force_password_change: 0,
    use_custom_permissions: 1,
    allowed_modules: JSON.stringify(JSON.stringify(checklistSlugs)),
    special_capabilities: '[]',
    permissions: '{}',
    rdv_access: '{}',
    raw_data: JSON.stringify({ id: 'user_checklists_str', username: 'testechecks', status: 'Ativo' }),
    created_at: '2026-11-30T10:00:00.000Z',
    updated_at: '2026-11-30T10:00:00.000Z'
  });

  const handler = createUserAccessHandler(() => executor);
  const resLogin = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: { action: 'login_verify', identifier: 'testechecks', password: '123456' }
    },
    resLogin
  );
  assert.equal(resLogin.statusCode, 200);
  assert.equal(resLogin.body.success, true);
  assert.deepEqual(resLogin.body.user.allowedModules, checklistSlugs);

  const access = effectiveAccess({
    id: 'user_checklists_str',
    username: 'testechecks',
    role: 'requester',
    status: 'Ativo',
    useCustomPermissions: true,
    allowedModules: JSON.stringify(checklistSlugs) as any
  } as any);
  for (const slug of checklistSlugs) {
    assert.equal(access.hasAccess(slug), true);
  }
});

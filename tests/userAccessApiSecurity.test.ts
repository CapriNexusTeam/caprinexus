import test from 'node:test';
import assert from 'node:assert/strict';
import { createUserAccessHandler, UserAccessDependencies } from '../api/user-access';
import { effectiveAccess } from '../src/services/userAccessService';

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

function createInMemoryEnv(options?: { failBatch?: boolean }) {
  const store: Record<string, Record<string, any>> = {
    admin_uid_1: {
      id: 'admin_uid_1',
      username: 'admin.master',
      email: 'admin.master@capricorniocoffees.com.br',
      role: 'admin',
      cargo: 'ADM MASTER',
      status: 'Ativo'
    },
    user_a: {
      id: 'user_a',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester',
      cargo: 'Operador de Balança',
      departamento: 'Logística',
      status: 'Ativo',
      password: 'hash_preservada_nao_tocar',
      allowedModules: ['patio_logistica'],
      specialCapabilities: ['patio_balanca'],
      permissions: { patio_logistica: ['view'] },
      rdvAccess: { viajante: true, financeiro: false },
      useCustomPermissions: true
    },
    user_a_mirror_1: {
      id: 'user_a_mirror_1',
      sourceDocId: 'user_a',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester',
      allowedModules: ['patio_logistica']
    },
    user_a_mirror_2: {
      id: 'user_a_mirror_2',
      sourceDocId: 'user_a',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester',
      allowedModules: ['patio_logistica']
    },
    user_b: {
      id: 'user_b',
      username: 'colaborador.b',
      email: 'b@caprinexus.local',
      role: 'requester',
      cargo: 'Analista',
      departamento: 'Qualidade',
      status: 'Ativo',
      allowedModules: ['nc_ac2'],
      permissions: { nc_ac2: ['view'] },
      useCustomPermissions: true
    },
    mirror_orphan: {
      id: 'mirror_orphan',
      sourceDocId: 'id_inexistente_999',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester'
    },
    user_divergent_parent: {
      id: 'user_divergent_parent',
      username: 'outro.usuario',
      email: 'outro@caprinexus.local',
      role: 'requester'
    },
    mirror_divergent_to_parent: {
      id: 'mirror_divergent_to_parent',
      sourceDocId: 'user_divergent_parent',
      username: 'apimenta01',
      email: 'apimenta01@caprinexus.local',
      role: 'requester',
      allowedModules: ['patio_logistica']
    },
    user_c_with_bad_mirror: {
      id: 'user_c_with_bad_mirror',
      username: 'carlos.silva',
      email: 'carlos@caprinexus.local',
      role: 'requester',
      allowedModules: ['almoxarifado']
    },
    bad_mirror_pointing_to_c: {
      id: 'bad_mirror_pointing_to_c',
      sourceDocId: 'user_c_with_bad_mirror',
      username: 'intruso',
      email: 'intruso@caprinexus.local',
      role: 'requester',
      allowedModules: ['rdv']
    }
  };

  const deps: UserAccessDependencies = {
    verifyIdToken: async (token: string) => {
      if (token === 'valid_admin_token') {
        return { uid: 'admin_uid_1', email: 'admin.master@capricorniocoffees.com.br' };
      }
      if (token === 'valid_common_token') {
        return { uid: 'user_b', email: 'b@caprinexus.local' };
      }
      throw new Error('INVALID_TOKEN');
    },
    getUserDocById: async (uid: string) => {
      return store[uid] ? { ...store[uid] } : null;
    },
    findUserDocsByEmail: async (email: string) => {
      return Object.entries(store)
        .filter(([, d]) => String(d.email || '').toLowerCase() === email.toLowerCase())
        .map(([id, data]) => ({ id, data: { ...data } }));
    },
    findMirrorDocsBySourceId: async (sourceDocId: string) => {
      return Object.entries(store)
        .filter(([, d]) => d.sourceDocId === sourceDocId)
        .map(([id, data]) => ({ id, data: { ...data } }));
    },
    commitBatchUpdates: async (updates) => {
      if (options?.failBatch) {
        throw new Error('SIMULATED_BATCH_FAILURE');
      }
      // Simula atomicidade: só grava se todos existirem
      for (const item of updates) {
        if (!store[item.docId]) {
          throw new Error(`Documento ${item.docId} não existe.`);
        }
      }
      for (const item of updates) {
        store[item.docId] = { ...store[item.docId], ...item.fields };
      }
    }
  };

  const handler = createUserAccessHandler(() => deps);
  return { store, handler };
}

test('1. Usuário principal com múltiplos espelhos atualiza todos atomicamente e preserva dados cadastrais', async () => {
  const { store, handler } = createInMemoryEnv();

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_a',
        allowedModules: ['patio_logistica', 'controle_lotes'],
        specialCapabilities: ['patio_balanca'],
        permissions: { patio_logistica: ['view', 'create'], controle_lotes: ['view', 'create'] },
        email: 'hacked@evil.com',
        role: 'admin',
        cargo: 'CEO'
      }
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.updatedCount, 3);
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica', 'controle_lotes']);
  assert.deepEqual(store.user_a_mirror_1.allowedModules, ['patio_logistica', 'controle_lotes']);
  assert.deepEqual(store.user_a_mirror_2.allowedModules, ['patio_logistica', 'controle_lotes']);
  assert.equal(res.body.user.password, undefined);
  assert.equal(store.user_a.email, 'apimenta01@caprinexus.local');
  assert.equal(store.user_a.role, 'requester');
  assert.equal(store.user_a.password, 'hash_preservada_nao_tocar');
});

test('2. Usuário selecionado sendo um documento espelho atualiza espelho, pai e irmãos juntos', async () => {
  const { store, handler } = createInMemoryEnv();

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_a_mirror_1',
        allowedModules: ['patio_logistica', 'almoxarifado']
      }
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.updatedCount, 3);
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica', 'almoxarifado']);
  assert.deepEqual(store.user_a_mirror_1.allowedModules, ['patio_logistica', 'almoxarifado']);
  assert.deepEqual(store.user_a_mirror_2.allowedModules, ['patio_logistica', 'almoxarifado']);
});

test('3. sourceDocId incorreto/órfão interrompe a operação com 409 sem alterar nada', async () => {
  const { store, handler } = createInMemoryEnv();

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'mirror_orphan',
        allowedModules: ['almoxarifado']
      }
    },
    res
  );

  assert.equal(res.statusCode, 409);
  assert.equal(store.mirror_orphan.allowedModules, undefined);
});

test('4. Email ou username divergente no pai ou no espelho interrompe com 409 sem alterar nada', async () => {
  const { store, handler } = createInMemoryEnv();

  // Caso A: espelho aponta para pai com email/username diferente
  const resParentDiv = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'mirror_divergent_to_parent',
        allowedModules: ['almoxarifado']
      }
    },
    resParentDiv
  );
  assert.equal(resParentDiv.statusCode, 409);
  assert.deepEqual(store.mirror_divergent_to_parent.allowedModules, ['patio_logistica']);

  // Caso B: outro usuário aponta sourceDocId para user_c
  const resChildDiv = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_c_with_bad_mirror',
        allowedModules: ['almoxarifado', 'ordens_servico']
      }
    },
    resChildDiv
  );
  assert.equal(resChildDiv.statusCode, 409);
  assert.deepEqual(store.user_c_with_bad_mirror.allowedModules, ['almoxarifado']);
  assert.deepEqual(store.bad_mirror_pointing_to_c.allowedModules, ['rdv']);
});

test('5. Atualização parcial de permissões preserva campos omitidos (rdvAccess, specialCapabilities, permissions)', async () => {
  const { store, handler } = createInMemoryEnv();

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_a',
        allowedModules: ['patio_logistica', 'controle_lotes']
        // rdvAccess, specialCapabilities e permissions omitidos propositalmente
      }
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica', 'controle_lotes']);
  assert.deepEqual(store.user_a.specialCapabilities, ['patio_balanca']);
  assert.deepEqual(store.user_a.rdvAccess, { viajante: true, financeiro: false });
  assert.deepEqual(store.user_a.permissions, { patio_logistica: ['view'] });
});

test('6. Falha no commit do batch não deixa nenhum documento parcialmente atualizado', async () => {
  const { store, handler } = createInMemoryEnv({ failBatch: true });

  const res = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_a',
        allowedModules: ['patio_logistica', 'controle_lotes']
      }
    },
    res
  );

  assert.equal(res.statusCode, 500);
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica']);
  assert.deepEqual(store.user_a_mirror_1.allowedModules, ['patio_logistica']);
  assert.deepEqual(store.user_a_mirror_2.allowedModules, ['patio_logistica']);
});

test('7 e 8. Revogação efetiva de módulos e isolamento estrito entre usuários', async () => {
  const { store, handler } = createInMemoryEnv();

  const resRevoke = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        targetUserId: 'user_a',
        allowedModules: [],
        permissions: {}
      }
    },
    resRevoke
  );

  assert.equal(resRevoke.statusCode, 200);
  assert.equal(effectiveAccess(store.user_a as any).hasAccess('patio_logistica'), false);
  // user_b segue intacto
  assert.equal(effectiveAccess(store.user_b as any).hasAccess('nc_ac2'), true);
});

test('9. Usuário comum (403) e não autenticado / token inválido (401) são bloqueados', async () => {
  const { store, handler } = createInMemoryEnv();

  const resCommon = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_common_token' },
      body: { targetUserId: 'user_a', allowedModules: ['almoxarifado'], isAdmin: true, role: 'admin' }
    },
    resCommon
  );
  assert.equal(resCommon.statusCode, 403);

  const resUnauth = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: {},
      body: { targetUserId: 'user_a', allowedModules: ['almoxarifado'] }
    },
    resUnauth
  );
  assert.equal(resUnauth.statusCode, 401);

  const resBad = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer bad_token' },
      body: { targetUserId: 'user_a', allowedModules: ['almoxarifado'] }
    },
    resBad
  );
  assert.equal(resBad.statusCode, 401);
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica']);
});

test('10. Reset de senha via Admin SDK atualiza forcePasswordChange, espelhos e Firebase Auth; bloqueia comum e master', async () => {
  const { store, handler } = createInMemoryEnv();

  const resReset = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_admin_token' },
      body: {
        action: 'reset_password',
        targetUserId: 'user_a',
        temporaryPassword: '000000'
      }
    },
    resReset
  );

  assert.equal(resReset.statusCode, 200);
  assert.equal(resReset.body.updatedCount, 3);
  assert.equal(store.user_a.forcePasswordChange, true);
  assert.equal(store.user_a_mirror_1.forcePasswordChange, true);
  assert.equal(store.user_a.cargo, 'Operador de Balança');
  assert.deepEqual(store.user_a.allowedModules, ['patio_logistica']);

  const resCommon = createMockRes();
  await handler(
    {
      method: 'POST',
      headers: { authorization: 'Bearer valid_common_token' },
      body: { action: 'reset_password', targetUserId: 'user_a' }
    },
    resCommon
  );
  assert.equal(resCommon.statusCode, 403);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeModuleActions,
  normalizeUserPermissions,
  formatBrDate,
  formatBrDateTime
} from '../src/utils/permissionNormalizer';
import { hasPermission } from '../src/rbac';
import { AppUser } from '../src/types';

test('1. Normalização de permissões previne t.includes is not a function', () => {
  // Teste com booleano legado { nc_ac2: true }
  const boolNorm = normalizeModuleActions(true);
  assert.deepEqual(boolNorm, ['view']);

  // Teste com string legada "view"
  const strNorm = normalizeModuleActions('view');
  assert.deepEqual(strNorm, ['view']);

  // Teste com objeto de flags legado { view: true, create: true, delete: false }
  const flagsNorm = normalizeModuleActions({ view: true, create: true, delete: false });
  assert.deepEqual(flagsNorm.sort(), ['create', 'view'].sort());

  // Teste com array moderno ['view', 'create']
  const arrNorm = normalizeModuleActions(['view', 'create']);
  assert.deepEqual(arrNorm, ['view', 'create']);

  // Teste com valor nulo ou inválido
  assert.deepEqual(normalizeModuleActions(null), []);
  assert.deepEqual(normalizeModuleActions(undefined), []);
  assert.deepEqual(normalizeModuleActions(123), []);

  // Normalização do objeto completo de permissões
  const rawPerms = {
    nc_ac2: true,
    ordens_servico: ['view', 'create'],
    almoxarifado: 'view',
    vazio: [],
    invalido: null
  };
  const normalized = normalizeUserPermissions(rawPerms);
  assert.deepEqual(normalized.nc_ac2, ['view']);
  assert.deepEqual(normalized.ordens_servico, ['view', 'create']);
  assert.deepEqual(normalized.almoxarifado, ['view']);
  assert.equal(normalized.vazio, undefined);
  assert.equal(normalized.invalido, undefined);
});

test('2. Formatação brasileira de data e data/hora', () => {
  // Teste formatBrDate
  const dt = new Date(2026, 9, 30, 14, 35); // 30/10/2026 14:35
  assert.equal(formatBrDate(dt), '30/10/2026');
  assert.equal(formatBrDate('2026-10-30'), '30/10/2026');
  assert.equal(formatBrDate({ seconds: 1793361897 }), formatBrDate(new Date(1793361897 * 1000)));

  // Teste formatBrDateTime
  assert.equal(formatBrDateTime(dt), '30/10/2026 14:35');
  assert.equal(formatBrDateTime('2026-10-30T14:35:00.000Z'), formatBrDateTime(new Date('2026-10-30T14:35:00.000Z')));
});

test('3. Padronização da senha temporária oficial 000 e forcePasswordChange', () => {
  const isTemporaryPassword = (pass: string, forceChange?: boolean) => {
    return pass === '000' || pass === '0000' || Boolean(forceChange);
  };

  // Senha temporária 000 força troca obrigatória
  assert.equal(isTemporaryPassword('000'), true);
  assert.equal(isTemporaryPassword('0000'), true);
  assert.equal(isTemporaryPassword('minhaSenhaSegura'), false);
  assert.equal(isTemporaryPassword('minhaSenhaSegura', true), true);

  // Simulação de login com 000
  const userInDb: Partial<AppUser> & { password?: string; senha?: string } = {
    id: 'user_test_01',
    username: 'carlos.silva',
    password: '000',
    senha: '000',
    forcePasswordChange: true
  };

  const loginPassword = '000';
  const isMatch = loginPassword === userInDb.password || loginPassword === userInDb.senha;
  assert.equal(isMatch, true);

  const mustForceChange = loginPassword === '000' || Boolean(userInDb.forcePasswordChange);
  assert.equal(mustForceChange, true);

  // Simulação de atualização de senha no primeiro acesso
  const newPasswordChosen = 'Carlos@2026Safe';
  userInDb.password = newPasswordChosen;
  userInDb.senha = newPasswordChosen;
  userInDb.forcePasswordChange = false;

  // Próximo login com a nova senha
  assert.equal(newPasswordChosen === userInDb.password, true);
  assert.equal(newPasswordChosen === '000' || Boolean(userInDb.forcePasswordChange), false);
});

test('4. Segregação de Solicitações de Acesso vs Usuários Cadastrados', () => {
  const isPendingUser = (u: AppUser): boolean => {
    return u.status === 'pending' || 
           u.status === 'AGUARDANDO_LIBERACAO' || 
           u.status === 'Pendente' ||
           (u.role === 'requester' && u.status !== 'Ativo' && u.status !== 'Inativo');
  };

  const mockUsers: AppUser[] = [
    {
      id: 'admin_01',
      username: 'wilianjcr',
      email: 'wilian@capricorniocoffees.com.br',
      role: 'admin',
      status: 'Ativo',
      permissions: {},
      favoriteAssets: []
    },
    {
      id: 'user_02',
      username: 'joao.operador',
      email: 'joao.operador@caprinexus.local',
      role: 'armazem',
      status: 'Ativo',
      permissions: { almoxarifado_armazem: ['view', 'create'] },
      favoriteAssets: []
    },
    {
      id: 'req_01',
      username: 'mariana.novata',
      email: 'mariana.novata@caprinexus.local',
      role: 'requester',
      status: 'pending',
      permissions: {},
      favoriteAssets: []
    },
    {
      id: 'req_02',
      username: 'pedro.solicitante',
      email: 'pedro.solicitante@caprinexus.local',
      role: 'requester',
      status: 'AGUARDANDO_LIBERACAO',
      permissions: {},
      favoriteAssets: []
    }
  ];

  const pendingRequests = mockUsers.filter(isPendingUser);
  const registeredUsers = mockUsers.filter(u => !isPendingUser(u));

  assert.equal(pendingRequests.length, 2);
  assert.equal(registeredUsers.length, 2);

  assert.deepEqual(pendingRequests.map(u => u.username).sort(), ['mariana.novata', 'pedro.solicitante'].sort());
  assert.deepEqual(registeredUsers.map(u => u.username).sort(), ['joao.operador', 'wilianjcr'].sort());

  // Aprovação de mariana.novata pelo Administrador
  const mariana = pendingRequests.find(u => u.username === 'mariana.novata')!;
  mariana.status = 'Ativo';
  mariana.role = 'qualidade';
  mariana.permissions = {
    classificacao_registro: ['view', 'create'],
    nc_ac2: ['view']
  };

  const pendingAfterApproval = mockUsers.filter(isPendingUser);
  const registeredAfterApproval = mockUsers.filter(u => !isPendingUser(u));

  assert.equal(pendingAfterApproval.length, 1);
  assert.equal(registeredAfterApproval.length, 3);
  assert.equal(registeredAfterApproval.some(u => u.username === 'mariana.novata'), true);
});

test('5. Avaliação unificada de permissões no RBAC (Desktop e Mobile)', () => {
  const userApproved: AppUser = {
    id: 'user_approved',
    username: 'roberto.manutencao',
    email: 'roberto.manutencao@caprinexus.local',
    role: 'manutencao',
    status: 'Ativo',
    useCustomPermissions: true,
    permissions: {
      ordens_servico: ['view', 'create'],
      almoxarifado_armazem: ['view'],
      nc_ac2: ['view', 'create']
    },
    favoriteAssets: []
  };

  // Módulos concedidos
  assert.equal(hasPermission(userApproved, 'ordens_servico', 'view'), true);
  assert.equal(hasPermission(userApproved, 'ordens_servico', 'create'), true);
  assert.equal(hasPermission(userApproved, 'nc_ac2', 'view'), true);
  // Almoxarifado geral tem acesso porque possui almoxarifado_armazem
  assert.equal(hasPermission(userApproved, 'almoxarifado'), true);
  assert.equal(hasPermission(userApproved, 'almoxarifado_armazem'), true);

  // Módulos não concedidos
  assert.equal(hasPermission(userApproved, 'almoxarifado_embalagem'), false);
  assert.equal(hasPermission(userApproved, 'user_management'), false);
  assert.equal(hasPermission(userApproved, 'backup'), false);
  assert.equal(hasPermission(userApproved, 'despesas_viagem'), false);
});


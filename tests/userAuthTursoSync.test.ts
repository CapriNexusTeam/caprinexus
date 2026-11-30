import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeUsername,
  normalizeLoginUsername,
  normalizeTemporaryPassword
} from '../src/services/userAccessService';

test('Normalização universal de username (remove @ inicial) e senha temporária (0000 <-> 000000)', () => {
  assert.equal(normalizeUsername('@testecheck'), 'testecheck');
  assert.equal(normalizeUsername('  @TesteCheck  '), 'testecheck');
  assert.equal(normalizeLoginUsername('  TesteCheck  '), 'testecheck');
  assert.equal(normalizeLoginUsername('Pedro Silvério'), 'pedro.silvério');
  assert.equal(normalizeTemporaryPassword('0000'), '000000');
  assert.equal(normalizeTemporaryPassword('000'), '000000');
  assert.equal(normalizeTemporaryPassword('000000'), '000000');
  assert.equal(normalizeTemporaryPassword('MinhaSenha123'), 'MinhaSenha123');
});

test('api/turso.ts implementa tabela capri_users, higienização de @ e ações upsert_user, reset_user_password e verify_user_login', () => {
  const apiPath = path.resolve(process.cwd(), 'api/turso.ts');
  const content = fs.readFileSync(apiPath, 'utf-8');

  assert.match(content, /CREATE TABLE IF NOT EXISTS capri_users/);
  assert.match(content, /REPLACE\(TRIM\(username\), '@', ''\)/);
  assert.match(content, /action === 'upsert_user'/);
  assert.match(content, /action === 'reset_user_password'/);
  assert.match(content, /action === 'verify_user_login'/);
  assert.match(content, /isPasswordEquivalent/);
});

test('AuthContext.tsx consulta verifyUserLoginInTurso antes de lançar Usuário não cadastrado e repara perfil no Turso', () => {
  const authPath = path.resolve(process.cwd(), 'src/context/AuthContext.tsx');
  const content = fs.readFileSync(authPath, 'utf-8');

  const tursoCallIndex = content.indexOf('verifyUserLoginInTurso(cleanId, pass)');
  const notFoundThrowIndex = content.indexOf("Usuário não cadastrado. Entre em contato com o administrador.");

  assert.ok(tursoCallIndex > -1, 'verifyUserLoginInTurso deve ser chamado em handleLogin');
  assert.ok(notFoundThrowIndex > tursoCallIndex, 'verifyUserLoginInTurso deve rodar antes de acusar Usuário não cadastrado');
  assert.match(content, /upsertUserInTurso\(/);
});

test('api/turso.ts suporta fetch_users e cargo ADM MASTER; saveUserAccess não trava no Firestore', () => {
  const apiPath = path.resolve(process.cwd(), 'api/turso.ts');
  const apiContent = fs.readFileSync(apiPath, 'utf-8');
  assert.match(apiContent, /action === 'fetch_users'/);
  assert.match(apiContent, /ADMIN_ROLES\.has\(cargo\)/);

  const servicePath = path.resolve(process.cwd(), 'src/services/userAccessService.ts');
  const serviceContent = fs.readFileSync(servicePath, 'utf-8');
  assert.match(serviceContent, /Espelhamento Firestore ignorado \(Turso é a fonte primária\)/);
  assert.match(serviceContent, /upsertUserInTurso\(/);
});

test('DataContext reinscreve usuários após onAuthStateChanged e sincroniza snapshot para Turso (sync_users_snapshot)', () => {
  const dataContextPath = path.resolve(process.cwd(), 'src/context/DataContext.tsx');
  const dcContent = fs.readFileSync(dataContextPath, 'utf-8');
  assert.match(dcContent, /onAuthStateChanged/);
  assert.match(dcContent, /firebaseAuthUid/);
  assert.match(dcContent, /syncUsersSnapshotToTurso/);

  const apiPath = path.resolve(process.cwd(), 'api/turso.ts');
  const apiContent = fs.readFileSync(apiPath, 'utf-8');
  assert.match(apiContent, /action === 'sync_users_snapshot'/);
  assert.match(apiContent, /INSERT OR IGNORE INTO capri_users/);
});



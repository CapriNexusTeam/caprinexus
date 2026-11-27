import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Acesso Total ADM / ADM MASTER e Usuário pedro.silvério (Caprinexus)', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. src/rbac.ts — isAdminOrMaster normaliza acentos, espaços e case', () => {
    const rbacContent = fs.readFileSync(path.join(rootDir, 'src/rbac.ts'), 'utf8');

    assert.match(
      rbacContent,
      /export\s+function\s+isAdminOrMaster\(/,
      'rbac.ts deve exportar isAdminOrMaster'
    );

    for (const variant of ['admin', 'adm', 'adm master', 'super_admin', 'pedro.silverio']) {
      assert.ok(rbacContent.includes(`'${variant}'`), `isAdminOrMaster deve reconhecer "${variant}"`);
    }

    assert.match(
      rbacContent,
      /normalize\(['"]NFD['"]\)/,
      'isAdminOrMaster deve normalizar acentos (ex: pedro.silvério -> pedro.silverio)'
    );
  });

  await t.test('2. Backend Turso (api/turso.ts) — Reconhecimento de ADM MASTER e pedro.silvério sem Firebase', () => {
    const apiTurso = fs.readFileSync(path.join(rootDir, 'api/turso.ts'), 'utf8');

    assert.match(
      apiTurso,
      /'adm master'[\s\S]*?'super_admin'/,
      'api/turso.ts deve reconhecer ADM MASTER e SUPER_ADMIN'
    );
    assert.match(
      apiTurso,
      /normalize\(['"]NFD['"]\)[\s\S]*?'pedro\.silverio'/,
      'api/turso.ts deve normalizar acento de pedro.silvério'
    );
    assert.ok(
      !apiTurso.includes('identitytoolkit.googleapis.com') && !apiTurso.includes('firestore.googleapis.com'),
      'api/turso.ts não deve depender de APIs do Firebase'
    );
  });
});

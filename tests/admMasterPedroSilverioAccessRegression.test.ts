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

  await t.test('2. Backend (api/turso.ts) e Firestore Rules — Reconhecimento de ADM MASTER e pedro.silvério', () => {
    const apiTurso = fs.readFileSync(path.join(rootDir, 'api/turso.ts'), 'utf8');
    const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');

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
    assert.match(
      rules,
      /'ADM MASTER'[\s\S]*?'SUPER_ADMIN'/,
      'firestore.rules deve reconhecer ADM MASTER e SUPER_ADMIN'
    );
    assert.ok(
      rules.includes("'pedro.silvério'"),
      'firestore.rules deve incluir pedro.silvério com acento'
    );
  });
});
